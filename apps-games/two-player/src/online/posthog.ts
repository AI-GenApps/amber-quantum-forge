import { type Metric, metric } from "@repo/duo-protocol/metrics";
import { type BeforeSendFn, posthog } from "posthog-js/dist/module.slim.no-external";
import { environment, permitted } from "./consent";

const token = "phc_rWmHM9XTKRpbJws9vRXDnQvXZZFZdFVpXcSeNffYycVX";
const fetchOptions: RequestInit = {
  cache: "no-store",
  get signal() {
    return permitted() ? AbortSignal.timeout(10000) : AbortSignal.abort();
  },
  credentials: "omit",
  referrerPolicy: "no-referrer",
  redirect: "error",
};
export const sanitize: BeforeSendFn = (data) => {
  if (!permitted()) return null;
  const parsed = metric.safeParse(data?.properties?.duo);
  if (!parsed.success || parsed.data.event !== data?.event) return null;
  const { event, distinct_id, properties } = parsed.data;
  return {
    event,
    uuid: crypto.randomUUID(),
    properties: {
      ...properties,
      token,
      distinct_id,
      environment,
      $process_person_profile: false,
      $geoip_disable: true,
    },
  };
};
let initialized = false;
export function capture(payload: Metric) {
  if (!permitted()) return;
  if (!initialized) {
    posthog.init(token, {
      api_host: "https://us.i.posthog.com",
      api_transport: "fetch",
      fetch_options: fetchOptions,
      disable_beacon: true,
      disable_compression: true,
      request_batching: false,
      persistence: "memory",
      disable_persistence: true,
      person_profiles: "never",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_performance: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_external_dependency_loading: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      advanced_disable_feature_flags: true,
      save_referrer: false,
      store_google: false,
      before_send: sanitize,
    });
    initialized = true;
  }
  posthog.capture(payload.event, { duo: payload });
}
