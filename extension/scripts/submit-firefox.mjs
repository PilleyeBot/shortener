import { amoFailureDiagnostic } from "./amo-diagnostics.mjs";
import { readFileSync } from "node:fs";
import { JwtApiAuth } from "../node_modules/web-ext/lib/util/submit-addon.js";
import { releaseContext } from "./release-context.mjs";
import { createAmoReadOnlyGet } from "./amo-read.mjs";
import { assertListingUpdate, assertSubmittedUpdate, verifySubmissionTree, runWebExtSign } from "./web-ext-release.mjs";
import { validateAmoMetadata, MetadataAdmissionError } from "./amo-metadata-policy.mjs";

let stage="admission";
let phase="admission";
try {
  const context=releaseContext();
  if(!context.ok){
    // Admission reasons are static local policy messages, never provider data.
    console.error(JSON.stringify({stage:"admission",reason:context.reason}));
    throw new Error("Release admission failed");
  }
  const tree=verifySubmissionTree(process.cwd());
  const metadata=JSON.parse(readFileSync("amo-metadata.json"));
  stage="metadata-admission";
  validateAmoMetadata(metadata);
  // An update never changes listing visibility: is_disabled must be absent, not false.
  if(tree.guid!=="shortener-companion-v2@shortener.invalid" || tree.version!==context.version || "is_disabled" in metadata || "privacy_policy" in metadata)
    throw new Error("Official CLI listing inputs require the stable GUID, admitted version and unchanged listing visibility");
  stage="preflight";
  phase="publisher-profile";
  const auth=new JwtApiAuth({apiKey:process.env.WEB_EXT_API_KEY,apiSecret:process.env.WEB_EXT_API_SECRET});
  const get=createAmoReadOnlyGet({token:()=>auth.signJWT()});
  const listing=await assertListingUpdate(get,tree,next=>{phase=next;});
  stage="official-web-ext";
  // The pinned CLI owns ALL upload/create/source writes. No custom write adapter.
  const result=await runWebExtSign();
  console.log(JSON.stringify({tool:"web-ext",...result}));
  if(result.exitCode!==0 || result.truncated)throw new Error("Official CLI failed; outcome requires reconciliation");
  stage="submitted-readback";
  await assertSubmittedUpdate(get,{...tree,...listing});
  console.log(JSON.stringify({version:context.version,channel:"listed",outcome:"submitted-for-review",listingVisibilityChanged:false,sourceAttached:true,privacyPolicyApplied:false,screenshotsApplied:false,approvalOrPublicAvailabilityClaimed:false}));
} catch(error) {
  if(error instanceof MetadataAdmissionError)console.error(JSON.stringify(error.diagnostic));
  console.error(JSON.stringify({stage,phase:stage==="preflight"?phase:stage,...amoFailureDiagnostic(error),outcome:"stopped",instruction:"Inspect sanitized CLI diagnostics and AMO uploads/add-on/version before any further write. No automatic resume or retry."}));
  process.exitCode=1;
}
