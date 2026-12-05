// Игра вписывается в безопасную область, сохраняя вертикальные пропорции 9:16.
export function gameScale() {
  const bounds = document.getElementById('viewport')?.getBoundingClientRect();
  const viewport = window.visualViewport;
  return Math.max(0.01, Math.min((bounds?.width ?? viewport?.width ?? window.innerWidth) / 360, (bounds?.height ?? viewport?.height ?? window.innerHeight) / 640));
}
