import { ProposalMetadata, ReportMetadata } from '../types';

const PINATA_JWT = import.meta.env.VITE_PINATA_JWT as string | undefined;

export interface IpfsUploadResult {
  cidOrPayload: string;
  storedOnIpfs: boolean;
}

/**
 * Tải JSON metadata lên IPFS thông qua Pinata nếu có VITE_PINATA_JWT.
 * Trong môi trường local/demo chưa cấu hình JWT, tự động fallback về JSON chuỗi hóa on-chain.
 */
export async function uploadJsonToIpfs(
  name: string,
  payload: Record<string, any>
): Promise<IpfsUploadResult> {
  if (PINATA_JWT && PINATA_JWT.trim().length > 10) {
    try {
      const response = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${PINATA_JWT.trim()}`,
        },
        body: JSON.stringify({
          pinataMetadata: { name },
          pinataContent: payload,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data?.IpfsHash) {
          return {
            cidOrPayload: `ipfs://${data.IpfsHash}`,
            storedOnIpfs: true,
          };
        }
      }
    } catch (err) {
      console.warn("Pinata upload failed, falling back to inline metadata:", err);
    }
  }

  return {
    cidOrPayload: JSON.stringify(payload),
    storedOnIpfs: false,
  };
}

export function isIpfsUri(value: string): boolean {
  return value.startsWith("ipfs://") || /^Qm[1-9A-HJ-NP-Za-km-z]{44}/.test(value) || value.startsWith("bafy");
}

export function toIpfsGatewayUrl(value: string): string {
  const cleanCid = value.replace(/^ipfs:\/\//, "").trim();
  return `https://gateway.pinata.cloud/ipfs/${cleanCid}`;
}

const ipfsJsonCache = new Map<string, Record<string, any>>();

async function fetchIpfsJson(rawCID: string): Promise<Record<string, any> | null> {
  if (!isIpfsUri(rawCID)) return null;
  if (ipfsJsonCache.has(rawCID)) {
    return ipfsJsonCache.get(rawCID)!;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(toIpfsGatewayUrl(rawCID), { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data === "object") {
      ipfsJsonCache.set(rawCID, data as Record<string, any>);
      return data as Record<string, any>;
    }
  } catch {
    // Fallback to raw CID display if gateway is unreachable
  } finally {
    window.clearTimeout(timer);
  }
  return null;
}

export function parseProposalMetadata(rawCID: string): ProposalMetadata {
  if (!rawCID) return {};
  try {
    if (rawCID.trim().startsWith("{")) {
      return JSON.parse(rawCID) as ProposalMetadata;
    }
  } catch {
    // Fall back to plain text description
  }
  return { description: rawCID };
}

export async function resolveProposalMetadata(rawCID: string): Promise<ProposalMetadata> {
  const local = parseProposalMetadata(rawCID);
  if (!rawCID || rawCID.trim().startsWith("{") || !isIpfsUri(rawCID)) {
    return local;
  }
  const remote = await fetchIpfsJson(rawCID);
  return remote ? (remote as ProposalMetadata) : local;
}

export function parseReportMetadata(rawCID: string): ReportMetadata | undefined {
  if (!rawCID) return undefined;
  try {
    if (rawCID.trim().startsWith("{")) {
      return JSON.parse(rawCID) as ReportMetadata;
    }
  } catch {
    // Fall back to CID / text
  }
  return { evidence: rawCID };
}

export async function resolveReportMetadata(rawCID: string): Promise<ReportMetadata | undefined> {
  const local = parseReportMetadata(rawCID);
  if (!rawCID || rawCID.trim().startsWith("{") || !isIpfsUri(rawCID)) {
    return local;
  }
  const remote = await fetchIpfsJson(rawCID);
  if (!remote) return local;
  return {
    ...(remote as ReportMetadata),
    evidence: (remote as ReportMetadata).evidence || rawCID,
  };
}
