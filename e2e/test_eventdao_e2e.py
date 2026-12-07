import json
import os
import subprocess
import sys
import urllib.request
from playwright.sync_api import sync_playwright

APP_URL = "http://127.0.0.1:5173"
RPC_URL = "http://127.0.0.1:8545"
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SCREENSHOT_DIR = os.environ.get(
    "SCREENSHOT_DIR",
    os.path.join(PROJECT_ROOT, "e2e", "screenshots"),
)
os.makedirs(SCREENSHOT_DIR, exist_ok=True)


def rpc_call(method: str, params=None):
    payload = json.dumps(
        {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or []}
    ).encode("utf-8")
    req = urllib.request.Request(
        RPC_URL, data=payload, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        if "error" in data:
            raise RuntimeError(f"RPC error {method}: {data['error']}")
        return data.get("result")


def deploy_local_contracts():
    env = os.environ.copy()
    env["XDG_CONFIG_HOME"] = "/tmp/.config"
    env["XDG_CACHE_HOME"] = "/tmp/.cache"
    env["XDG_DATA_HOME"] = "/tmp/.local/share"
    env["CI"] = "true"
    res = subprocess.run(
        ["npx", "hardhat", "run", "scripts/deploy.ts", "--network", "localhost"],
        cwd=PROJECT_ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    print(res.stdout)


def make_wallet_init_script(initial_account: str, initial_chain_id: str = "0x7a69") -> str:
    return f"""
    (() => {{
      const RPC_URL = "{RPC_URL}";
      let currentAccount = "{initial_account}";
      let currentChainId = "{initial_chain_id}";
      const listeners = {{}};

      const emit = (event, payload) => {{
        (listeners[event] || []).forEach((fn) => fn(payload));
      }};

      window.__testWallet = {{
        setAccount(acc) {{
          currentAccount = acc;
          emit("accountsChanged", acc ? [acc] : []);
        }},
        setChainId(cid) {{
          currentChainId = cid;
          emit("chainChanged", cid);
        }},
      }};

      window.ethereum = {{
        isMetaMask: true,
        on(event, handler) {{
          listeners[event] = listeners[event] || [];
          listeners[event].push(handler);
        }},
        removeListener(event, handler) {{
          listeners[event] = (listeners[event] || []).filter((h) => h !== handler);
        }},
        async request({{ method, params }}) {{
          if (method === "eth_requestAccounts" || method === "eth_accounts") {{
            return currentAccount ? [currentAccount] : [];
          }}
          if (method === "eth_chainId") {{
            return currentChainId;
          }}
          if (method === "net_version") {{
            return String(parseInt(currentChainId, 16));
          }}
          if (method === "wallet_switchEthereumChain") {{
            const target = params?.[0]?.chainId;
            if (target) {{
              currentChainId = target;
              emit("chainChanged", target);
            }}
            return null;
          }}
          if (method === "wallet_addEthereumChain") {{
            return null;
          }}

          const res = await fetch(RPC_URL, {{
            method: "POST",
            headers: {{ "Content-Type": "application/json" }},
            body: JSON.stringify({{
              jsonrpc: "2.0",
              id: Date.now(),
              method,
              params: params || [],
            }}),
          }});
          const json = await res.json();
          if (json.error) {{
            const err = new Error(json.error.message || "RPC Error");
            err.code = json.error.code;
            err.data = json.error.data;
            throw err;
          }}
          return json.result;
        }},
      }};
    }})();
    """


def run_tests():
    print("🚀 Deploying contracts & seeding local Hardhat node...")
    deploy_local_contracts()
    accounts = rpc_call("eth_accounts")
    assert len(accounts) >= 6, f"Expected >= 6 Hardhat accounts, got {len(accounts)}"
    deployer = accounts[0]
    member4 = accounts[4]
    member5 = accounts[5]

    results = []

    def record(name: str, passed: bool, detail: str = ""):
        status = "PASS" if passed else "FAIL"
        print(f"[{status}] {name}" + (f" — {detail}" if detail else ""))
        results.append((name, passed, detail))
        if not passed:
            raise AssertionError(f"Test failed: {name} ({detail})")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # =========================================================
        # GROUP A: Read-only mode (No MetaMask installed)
        # =========================================================
        ctx_readonly = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx_readonly.new_page()
        console_errors = []
        page_errors = []
        dialogs = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))

        page.goto(APP_URL)
        page.wait_for_load_state("networkidle")
        page.wait_for_selector("article", timeout=15000)

        cards_count = page.locator("article").count()
        record("A1. Read-only load without MetaMask", cards_count == 4, f"Rendered {cards_count} seeded proposals")

        # Verify hero stats
        hero_text = page.locator("section#top").inner_text()
        record(
            "A2. Hero treasury stats accuracy",
            "2.25" in hero_text and "4" in hero_text,
            "Verified 4 total proposals and 2.25 ETH raised",
        )

        # Filter tabs
        page.get_by_role("tab", name="Biểu quyết").click()
        voting_count = page.locator("article").count()
        page.get_by_role("tab", name="Gây quỹ").click()
        funding_count = page.locator("article").count()
        page.get_by_role("tab", name="Giải ngân & Báo cáo").click()
        report_count = page.locator("article").count()
        page.get_by_role("tab", name="Hoàn thành").click()
        done_count = page.locator("article").count()
        page.get_by_role("tab", name="Tất cả").click()
        all_count = page.locator("article").count()
        record(
            "A3. Status filter tabs",
            (voting_count, funding_count, report_count, done_count, all_count) == (1, 1, 1, 1, 4),
            f"Counts={(voting_count, funding_count, report_count, done_count, all_count)}",
        )

        # Search + Clear Filter
        search_box = page.get_by_label("Tìm kiếm đề xuất sự kiện")
        search_box.fill("Hackathon")
        hackathon_matches = page.locator("article").count()
        search_box.fill("KhongTonTaiXYZ")
        empty_visible = page.get_by_text("Chưa có đề xuất nào khớp với bộ lọc").is_visible()
        page.get_by_role("button", name="Xóa bộ lọc").click()
        restored_count = page.locator("article").count()
        record(
            "A4. Search & empty state reset",
            hackathon_matches == 1 and empty_visible and restored_count == 4,
            "Search narrowed to 1, empty state shown, filter reset to 4",
        )

        # On-chain activity ledger view
        page.get_by_role("button", name="Xem sổ cái giao dịch").click()
        page.wait_for_selector("table tbody tr", timeout=10000)
        ledger_rows = page.locator("table tbody tr").count()
        page.get_by_label("Lọc loại sự kiện on-chain").select_option("TrancheWithdrawn")
        tranche_rows = page.locator("table tbody tr").count()
        record(
            "A5. On-chain activity ledger & event filter",
            ledger_rows >= 10 and tranche_rows == 3,
            f"Total events={ledger_rows}, TrancheWithdrawn={tranche_rows}",
        )
        page.screenshot(path=os.path.join(SCREENSHOT_DIR, "02_activity_ledger_desktop.png"), full_page=True)

        # Switch back to proposal list and screenshot
        page.get_by_role("button", name="Danh sách sự kiện").click()
        page.wait_for_selector("article")
        page.screenshot(path=os.path.join(SCREENSHOT_DIR, "01_home_desktop.png"), full_page=True)

        # Connect wallet without extension should show toast (not window.alert)
        page.get_by_role("button", name="Kết nối ví").click()
        toast_visible = page.get_by_text("Chưa phát hiện ví Web3 trên trình duyệt").is_visible()
        record(
            "A6. Graceful wallet-missing toast (no alert())",
            toast_visible and len(dialogs) == 0,
            "Toast displayed cleanly with 0 alert dialogs",
        )
        page.get_by_role("button", name="Đóng thông báo").click()

        # Responsive checks on read-only page
        for label, vp in [("desktop_1440", {"width": 1440, "height": 900}), ("tablet_768", {"width": 768, "height": 1024}), ("mobile_375", {"width": 375, "height": 812})]:
            page.set_viewport_size(vp)
            page.wait_for_timeout(200)
            overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            page.screenshot(path=os.path.join(SCREENSHOT_DIR, f"responsive_{label}.png"), full_page=True)
            record(f"C. Responsive check ({label})", not overflow, f"No horizontal overflow at {vp['width']}x{vp['height']}")

        if console_errors:
            print("Captured console errors:", console_errors)
        record(
            "A7. Zero console/page errors in read-only flow",
            len(console_errors) == 0 and len(page_errors) == 0,
            f"console_errors={len(console_errors)} ({console_errors}), page_errors={len(page_errors)}",
        )
        ctx_readonly.close()

        # =========================================================
        # GROUP B: Live Wallet E2E Governance & Escrow Lifecycle
        # =========================================================
        ctx_wallet = browser.new_context(viewport={"width": 1440, "height": 900})
        ctx_wallet.add_init_script(make_wallet_init_script(member5, "0x7a69"))
        wpage = ctx_wallet.new_page()
        w_console_errors = []
        w_page_errors = []
        w_dialogs = []
        wpage.on("console", lambda msg: w_console_errors.append(msg.text) if msg.type == "error" else None)
        wpage.on("pageerror", lambda err: w_page_errors.append(str(err)))
        wpage.on("dialog", lambda d: (w_dialogs.append(d.message), d.dismiss()))

        wpage.goto(APP_URL)
        wpage.wait_for_load_state("networkidle")
        wpage.wait_for_selector("article", timeout=15000)

        # B1: Check <100 EVT warning in CreateProposalModal for member5 (0 EVT)
        wpage.get_by_role("button", name="Đề xuất sự kiện mới").click()
        wpage.wait_for_selector("[role='dialog']")
        min_warn = wpage.get_by_text("Cần tối thiểu 100 EVT").is_visible()
        submit_disabled = wpage.get_by_role("button", name="Gửi đề xuất lên chuỗi").is_disabled()
        wpage.keyboard.press("Escape")
        modal_closed_esc = wpage.locator("[role='dialog']").count() == 0
        record(
            "B1. Min token guard (<100 EVT) & Escape closes modal",
            min_warn and submit_disabled and modal_closed_esc,
            "Blocked proposal creation at 0 EVT; Escape closed dialog",
        )

        # Switch to member4 and Join DAO (0.2 ETH -> 200 EVT)
        wpage.evaluate(f"window.__testWallet.setAccount('{member4}')")
        wpage.wait_for_timeout(300)
        wpage.get_by_role("button", name="Nhận EVT").click()
        wpage.wait_for_selector("[role='dialog']")
        wpage.get_by_role("button", name="0.2", exact=True).click()
        wpage.get_by_role("button", name="Xác nhận đổi EVT").click()
        wpage.get_by_text("Đã tham gia EventDAO").wait_for(timeout=15000)
        evt_text = wpage.locator("header").inner_text()
        record("B2. Join DAO (0.2 ETH -> 200 EVT)", "200 EVT" in evt_text, "Header updated to 200 EVT")

        # B3: Create Proposal #5 as member4
        wpage.get_by_role("button", name="Đề xuất sự kiện mới").click()
        wpage.get_by_label("Tiêu đề sự kiện *").fill("Workshop Kiểm thử DApp bằng Playwright")
        wpage.get_by_label("Mô tả chi tiết và dự toán ngân sách *").fill(
            "Hướng dẫn viết E2E test cho hợp đồng Solidity và React frontend trên mạng Hardhat."
        )
        wpage.get_by_label("Địa điểm").fill("Phòng Lab Innovation B2")
        wpage.get_by_label("Ngày tổ chức").fill("2026-12-26")
        wpage.get_by_label("Mục tiêu ngân sách (ETH) *").fill("0.5")
        wpage.get_by_label("Thời hạn gây quỹ (ngày) *").fill("5")
        wpage.get_by_role("button", name="Gửi đề xuất lên chuỗi").click()
        try:
            wpage.get_by_text("Đã tạo đề xuất mới").wait_for(timeout=15000)
        except Exception:
            wpage.screenshot(path=os.path.join(SCREENSHOT_DIR, "debug_b3_failure.png"), full_page=True)
            print("DEBUG B3 body text:", wpage.locator("body").inner_text()[:1500])
            print("DEBUG B3 console errors:", w_console_errors)
            raise
        new_prop_visible = wpage.get_by_text("Workshop Kiểm thử DApp bằng Playwright").is_visible()
        record("B3. Create Proposal #5 on-chain", new_prop_visible, "Proposal #5 appeared on UI")

        # B4: Snapshot protection error test — member4 votes on Proposal #4 (created before member4 joined)
        prop4_card = wpage.locator("article").filter(has_text="Web3 University Hackathon 2026")
        prop4_card.get_by_role("button", name="Đồng ý").click()
        snapshot_err_visible = wpage.get_by_text("chưa có token EVT tại thời điểm chốt (snapshot)").wait_for(timeout=10000)
        record(
            "B4. Snapshot vote protection error toast",
            True,
            "Readable Vietnamese error shown when voting without snapshot weight",
        )

        # B5: Switch to deployer (1000 EVT at snapshot) -> open Proposal #5 Detail Modal -> Vote in-place
        wpage.evaluate(f"window.__testWallet.setAccount('{deployer}')")
        wpage.wait_for_timeout(400)
        prop5_card = wpage.locator("article").filter(has_text="Workshop Kiểm thử DApp bằng Playwright")
        prop5_card.get_by_role("button", name="Xem chi tiết").click()
        wpage.wait_for_selector("[role='dialog']")
        wpage.screenshot(path=os.path.join(SCREENSHOT_DIR, "03_proposal_detail_voting.png"))
        wpage.get_by_role("button", name="Bỏ phiếu Tán thành").click()
        wpage.get_by_text("Bạn đã biểu quyết đề xuất này").wait_for(timeout=15000)
        record(
            "B5. Vote inside ProposalDetailModal updates live without stale state",
            True,
            "Detail modal updated live to 'Bạn đã biểu quyết đề xuất này'",
        )
        wpage.get_by_role("button", name="Đóng", exact=True).click()

        # B6: Fast-forward voting time -> Finalize Voting -> Contribute 0.5 ETH -> Finalize Funding
        rpc_call("evm_increaseTime", [610])
        rpc_call("evm_mine", [])
        wpage.reload()
        wpage.wait_for_load_state("networkidle")
        wpage.wait_for_selector("article", timeout=15000)

        prop5_card = wpage.locator("article").filter(has_text="Workshop Kiểm thử DApp bằng Playwright")
        prop5_card.get_by_role("button", name="Chốt kết quả").click()
        wpage.get_by_text("Đã chốt kết quả biểu quyết").wait_for(timeout=15000)
        prop5_card.get_by_role("button", name="Góp ETH").wait_for(timeout=10000)

        prop5_card.get_by_role("button", name="Góp ETH").click()
        wpage.wait_for_selector("[role='dialog']")
        wpage.get_by_role("button", name="0.5", exact=True).click()
        wpage.get_by_role("button", name="Xác nhận đóng góp").click()
        wpage.get_by_text("Đã đóng góp vào quỹ sự kiện").wait_for(timeout=15000)
        prop5_card.get_by_role("button", name="Chốt quỹ").wait_for(timeout=10000)
        prop5_card.get_by_role("button", name="Chốt quỹ").click()
        wpage.get_by_text("Đã chốt giai đoạn gây quỹ").wait_for(timeout=15000)
        record(
            "B6. Finalize Voting -> Contribute 0.5 ETH -> Finalize Funding",
            "Đạt mục tiêu quỹ" in prop5_card.inner_text(),
            "Proposal #5 reached Funded state",
        )

        # B7: Switch to Organizer (member4) -> Withdraw 70% -> Submit Report
        wpage.evaluate(f"window.__testWallet.setAccount('{member4}')")
        wpage.wait_for_timeout(400)
        prop5_card = wpage.locator("article").filter(has_text="Workshop Kiểm thử DApp bằng Playwright")
        prop5_card.get_by_role("button", name="Rút 70% đợt 1").click()
        wpage.get_by_text("Đã giải ngân 70% đợt 1").wait_for(timeout=15000)

        prop5_card.get_by_role("button", name="Nộp báo cáo").click()
        wpage.wait_for_selector("[role='dialog']")
        wpage.get_by_label("Số tiền thực chi (ETH) *").fill("0.49")
        wpage.get_by_label("Số người tham dự").fill("92")
        wpage.get_by_label("Tóm tắt kết quả và minh chứng *").fill(
            "Đã hoàn thành workshop với 92 sinh viên, đầy đủ chứng từ chi tiêu."
        )
        wpage.get_by_role("button", name="Nộp báo cáo nghiệm thu").click()
        wpage.get_by_text("Đã nộp báo cáo nghiệm thu").wait_for(timeout=15000)
        record(
            "B7. Organizer withdraws 70% & submits report",
            "Thực hiện & Nghiệm thu" in prop5_card.inner_text(),
            "70% released and report submitted",
        )

        # B8: Switch to deployer -> Approve Report -> Advance time -> Finalize Report -> Completed
        wpage.evaluate(f"window.__testWallet.setAccount('{deployer}')")
        wpage.wait_for_timeout(400)
        prop5_card = wpage.locator("article").filter(has_text="Workshop Kiểm thử DApp bằng Playwright")
        prop5_card.get_by_role("button", name="Duyệt báo cáo").click()
        wpage.wait_for_selector("[role='dialog']")
        wpage.get_by_role("dialog").get_by_role("button", name="Duyệt báo cáo").click()
        wpage.get_by_text("Bạn đã biểu quyết báo cáo này").wait_for(timeout=15000)
        wpage.get_by_role("button", name="Đóng", exact=True).click()

        rpc_call("evm_increaseTime", [610])
        rpc_call("evm_mine", [])
        wpage.reload()
        wpage.wait_for_load_state("networkidle")
        wpage.wait_for_selector("article", timeout=15000)

        prop5_card = wpage.locator("article").filter(has_text="Workshop Kiểm thử DApp bằng Playwright")
        prop5_card.get_by_role("button", name="Chốt báo cáo").click()
        wpage.get_by_text("Đã chốt nghiệm thu báo cáo").wait_for(timeout=15000)
        completed_badge = "Hoàn thành giải ngân" in prop5_card.inner_text()
        wpage.screenshot(path=os.path.join(SCREENSHOT_DIR, "04_completed_state.png"), full_page=True)
        record(
            "B8. Report approved & 30% final tranche released (Completed)",
            completed_badge,
            "Proposal #5 completed full 6-step lifecycle",
        )

        # B9: Wrong Network Banner & 1-click Switch Recovery
        wpage.evaluate("window.__testWallet.setChainId('0x1')")
        wpage.get_by_text("Ví đang kết nối sai mạng").wait_for(timeout=10000)
        wpage.get_by_role("button", name="Chuyển sang đúng mạng").click()
        wpage.wait_for_timeout(400)
        wrong_net_gone = wpage.get_by_text("Ví đang kết nối sai mạng").count() == 0
        record(
            "B9. Wrong network banner & switch recovery",
            wrong_net_gone,
            "Banner displayed on chain 1 and cleared after switching to 31337",
        )

        # Note: expected EVM revert in B4 may log ethers/browser console noise or not; verify 0 page errors and 0 window.alert dialogs
        record(
            "B10. Zero uncaught page errors & zero alert() dialogs",
            len(w_page_errors) == 0 and len(w_dialogs) == 0,
            f"page_errors={len(w_page_errors)}, dialogs={len(w_dialogs)}",
        )
        ctx_wallet.close()
        browser.close()

    print(f"\nALL {len(results)} PLAYWRIGHT E2E CHECKS PASSED!")


if __name__ == "__main__":
    run_tests()
