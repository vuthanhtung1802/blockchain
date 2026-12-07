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
