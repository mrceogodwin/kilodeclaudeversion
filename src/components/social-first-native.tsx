import { SocialFirst } from "@/components/social-first";
import type { ComponentProps } from "react";

/**
 * The native shell now lives inside SocialFirst so its header, feed, shortcuts
 * and bottom dock share one layout tree and one scroll context.
 */
export function SocialFirstNative(props: ComponentProps<typeof SocialFirst>) {
  return <SocialFirst {...props} />;
}
