"use client";
import { Amplify } from "aws-amplify";
import outputs from "../../amplify_outputs.json";

/** True once the Amplify backend (auth + data) has been deployed. */
export const isCloudConfigured = Boolean((outputs as Record<string, unknown>).auth && (outputs as Record<string, unknown>).data);

let configured = false;
export function configureAmplify() {
  if (configured || !isCloudConfigured) return;
  Amplify.configure(outputs as Parameters<typeof Amplify.configure>[0]);
  configured = true;
}
