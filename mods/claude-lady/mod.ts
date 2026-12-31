import { createRider } from "./runtime.ts";

let active: ReturnType<typeof createRider> | undefined;
function rider() {
  // The loader publishes manifests only after all static imports have run.
  return active ??= createRider((globalThis as any).__kartmods ?? []);
}
export default {
  rider: ({ load, args }: any) => rider().skinnedRider(load, args),
  onKart: ({ ordinary, kartId }: any) => active?.onKart(ordinary, kartId),
};
