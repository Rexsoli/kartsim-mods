export default {
  rider() { console.log("[hello-code] rider hook reached"); return undefined; },
  onKart({ kartId }) { console.log("[hello-code] kart", kartId); },
  kart({ kartItem }) { console.log("[hello-code] kart paint hook", kartItem.itemId); },
};
