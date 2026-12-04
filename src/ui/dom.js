export function q1(selector) {
  return document.querySelector(selector);
}

export function qa(selector) {
  return [...document.querySelectorAll(selector)];
}
