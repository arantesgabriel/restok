const desktopMotion = "(min-width: 900px) and (prefers-reduced-motion: no-preference)";

let signupNavigationTime: number | null = null;
let finishNavigation: (() => void) | undefined;
let signupTransitionFinished: Promise<void> | undefined;

export function navigateAfterSignup(navigate: () => void) {
  signupNavigationTime = Date.now();
  if (!window.matchMedia(desktopMotion).matches || !document.startViewTransition) {
    navigate();
    return;
  }

  const root = document.documentElement;
  root.dataset.signupMotion = "active";
  const transition = document.startViewTransition(async () => {
    let timeout: number | undefined;
    const ready = new Promise<void>(resolve => {
      finishNavigation = resolve;
      timeout = window.setTimeout(resolve, 2200);
    });
    try {
      navigate();
      await ready;
    } finally {
      window.clearTimeout(timeout);
      finishNavigation = undefined;
    }
  });
  signupTransitionFinished = transition.finished.catch(() => {}).finally(() => {
    delete root.dataset.signupMotion;
    signupTransitionFinished = undefined;
  });
}

export function consumeSignupNavigation() {
  const time = signupNavigationTime;
  signupNavigationTime = null;
  return time !== null && Date.now() - time < 30_000;
}

export function getSignupTransitionFinished() {
  return signupTransitionFinished;
}

export function hasSignupViewTransition() {
  return Boolean(finishNavigation);
}

export function completeSignupNavigation() {
  finishNavigation?.();
}
