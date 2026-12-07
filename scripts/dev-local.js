const { spawn } = require("child_process");
const http = require("http");

const RPC_HOST = "127.0.0.1";
const RPC_PORT = 8545;

function checkRpcReady() {
  return new Promise((resolve) => {
    const payload = JSON.stringify({
      jsonrpc: "2.0",
      method: "eth_blockNumber",
      params: [],
      id: 1,
    });
    const req = http.request(
      {
        hostname: RPC_HOST,
        port: RPC_PORT,
        path: "/",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
        timeout: 1000,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.write(payload);
    req.end();
  });
}

function runCommand(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: "inherit",
      shell: process.platform === "win32",
      ...opts,
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

function spawnManaged(cmd, args, children) {
  const child = spawn(cmd, args, {
    stdio: "inherit",
    detached: process.platform !== "win32",
    shell: process.platform === "win32",
  });
  children.push(child);
  return child;
}

function killManaged(children) {
  for (const child of children) {
    if (!child || child.killed || child.exitCode !== null) continue;
    try {
      if (process.platform !== "win32") {
        process.kill(-child.pid, "SIGTERM");
      } else {
        child.kill("SIGTERM");
      }
    } catch {
      try {
        child.kill("SIGTERM");
      } catch {
        // Ignore already-exited processes
      }
    }
  }
}

async function main() {
  const children = [];
  let shuttingDown = false;

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\n🛑 Đang dừng Hardhat node và Frontend...");
    killManaged(children);
    setTimeout(() => process.exit(exitCode), 300);
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));

  try {
    const alreadyRunning = await checkRpcReady();
    if (alreadyRunning) {
      console.log("ℹ️  Phát hiện Hardhat node đang chạy sẵn tại http://127.0.0.1:8545.");
    } else {
      console.log("⛓️  Đang khởi chạy Hardhat local node (cổng 8545)...");
      const nodeProc = spawnManaged("npx", ["hardhat", "node"], children);
      nodeProc.on("exit", (code) => {
        if (!shuttingDown) {
          console.error(`❌ Hardhat node đã dừng đột ngột (code ${code ?? "null"}).`);
          shutdown(code || 1);
        }
      });

      const deadline = Date.now() + 30000;
      let ready = false;
      while (Date.now() < deadline && !shuttingDown) {
        if (await checkRpcReady()) {
          ready = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 400));
      }

      if (!ready) {
        throw new Error("Hardhat node không phản hồi trên cổng 8545 sau 30 giây.");
      }
    }

    console.log("📦 Đang deploy smart contract & seed dữ liệu mẫu...");
    await runCommand("npx", ["hardhat", "run", "scripts/deploy.ts", "--network", "localhost"]);

    console.log("🌐 Đang khởi chạy Frontend Vite (http://localhost:5173)...");
    const feProc = spawnManaged("npm", ["--prefix", "frontend", "run", "dev"], children);
    feProc.on("exit", (code) => {
      if (!shuttingDown) {
        shutdown(code || 0);
      }
    });
  } catch (err) {
    console.error("❌ Lỗi khởi chạy:", err.message || err);
    shutdown(1);
  }
}

main();
