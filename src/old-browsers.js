// iOS 15.0~15.3(at, hasOwn, dialog)과 Chrome 92 이하(at, hasOwn)에는 없는 것. main.jsx가 가장 먼저 읽는다. 없으면 화면이 아예 켜지지 않는다
if (!Array.prototype.at) {
  const at = function at(n) { const i = Math.trunc(n) || 0; return this[i < 0 ? this.length + i : i]; };
  for (const T of [Array, String]) Object.defineProperty(T.prototype, 'at', { value: at, writable: true, configurable: true });
}
if (!Object.hasOwn) Object.defineProperty(Object, 'hasOwn', { value: (o, k) => Object.prototype.hasOwnProperty.call(o, k), writable: true, configurable: true });
if (!window.HTMLDialogElement) {
  const P = HTMLElement.prototype;
  P.showModal = function showModal() { this.setAttribute('open', ''); this.open = true; };
  P.close = function close() { this.removeAttribute('open'); this.open = false; this.dispatchEvent(new Event('close')); };
}
