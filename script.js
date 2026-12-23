
/* =========================================
   OKAZAKI OTOMACHI
   Interactions / Accessibility / Motion
========================================= */

(() => {
  "use strict";

  const root = document.documentElement;
  const $ = (selector) => document.querySelector(selector);

  /* -------------------------------
     Accessibility preferences
  -------------------------------- */

  const settingsKey = "otomachi-display-settings-v2";
  const sizeSelect = $("#siteTextSize");
  const contrastButton = $("#siteContrast");
  const motionButton = $("#siteMotion");
  const resetButton = $("#siteReset");

  const systemPrefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const defaults = {
    size: "normal",
    contrast: false,
    motion: systemPrefersReducedMotion
  };

  function readSettings() {
    try {
      const saved = localStorage.getItem(settingsKey);
      if (!saved) return { ...defaults };

      const parsed = JSON.parse(saved);

      return {
        size: ["normal", "large", "xlarge"].includes(parsed.size)
          ? parsed.size
          : defaults.size,
        contrast: typeof parsed.contrast === "boolean"
          ? parsed.contrast
          : defaults.contrast,
        motion: typeof parsed.motion === "boolean"
          ? parsed.motion
          : defaults.motion
      };
    } catch {
      return { ...defaults };
    }
  }

  let settings = readSettings();

  function saveSettings() {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      // Private browsing or blocked storage: settings still work this visit.
    }
  }

  function applySettings() {
    root.dataset.siteSize = settings.size;
    root.dataset.siteContrast = settings.contrast ? "on" : "off";
    root.dataset.siteMotion = settings.motion ? "off" : "on";

    if (sizeSelect) sizeSelect.value = settings.size;

    if (contrastButton) {
      contrastButton.setAttribute("aria-pressed", String(settings.contrast));
      contrastButton.textContent = settings.contrast
        ? "標準コントラストへ"
        : "高コントラスト";
    }

    if (motionButton) {
      motionButton.setAttribute("aria-pressed", String(settings.motion));
      motionButton.textContent = settings.motion
        ? "動きを戻す"
        : "動きを減らす";
    }

    // Keep the billboard and its controls in sync with motion preferences.
    syncBillboardMotion();
  }

  if (sizeSelect) {
    sizeSelect.addEventListener("change", () => {
      settings.size = sizeSelect.value;
      applySettings();
      saveSettings();
    });
  }

  if (contrastButton) {
    contrastButton.addEventListener("click", () => {
      settings.contrast = !settings.contrast;
      applySettings();
      saveSettings();
    });
  }

  if (motionButton) {
    motionButton.addEventListener("click", () => {
      settings.motion = !settings.motion;
      applySettings();
      saveSettings();
    });
  }

  if (resetButton) {
    resetButton.addEventListener("click", () => {
      settings = {
        ...defaults,
        motion: systemPrefersReducedMotion
      };
      applySettings();
      saveSettings();
    });
  }

  /* -------------------------------
     Reduced-motion aware animations
  -------------------------------- */

  const motionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  function shouldReduceMotion() {
    return settings.motion || Boolean(motionQuery && motionQuery.matches);
  }

  const revealElements = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window && revealElements.length) {
    root.classList.add("js-motion");

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -35px 0px"
    });

    revealElements.forEach((element) => {
      if (shouldReduceMotion()) {
        element.classList.add("is-visible");
      } else {
        revealObserver.observe(element);
      }
    });

    function showAllReveals() {
      revealElements.forEach((element) => {
        element.classList.add("is-visible");
      });
    }

    function refreshMotionPreference() {
      if (shouldReduceMotion()) showAllReveals();
    }

    if (motionQuery && motionQuery.addEventListener) {
      motionQuery.addEventListener("change", refreshMotionPreference);
    }

    // Ensure content never remains hidden after returning to the tab.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && shouldReduceMotion()) {
        showAllReveals();
      }
    });
  }

  /* -------------------------------
     Animated LED billboard
  -------------------------------- */

  const billboard = $("#otmBillboard");
  const prefix = $("#otmPrefix");
  const message = $("#otmMessage");
  const sub = $("#otmSub");
  const counter = $("#boardCounter");
  const progressBar = $("#otmProgressBar");
  const pauseButton = $("#otmPause");
  const nextButton = $("#otmNext");
  const prevButton = $("#otmPrev");
  const boardHint = $("#boardHint");

  const slides = [
    {
      prefix: "SYSTEM READY",
      message: "START",
      sub: "YOUR STORY STARTS HERE."
    },
    {
      prefix: "NEXT EVENT",
      message: "青春を、もう一度。",
      sub: "2027.08.14 / A DAY TO SHINE AGAIN."
    },
    {
      prefix: "NOW LOADING...",
      message: "YOUR STAGE",
      sub: "YOUR TALENT. YOUR EXPRESSION."
    },
    {
      prefix: "NEW CONNECTION FOUND",
      message: "好きが、動き出す。",
      sub: "ONE IDEA CAN CHANGE A TOWN."
    },
    {
      prefix: "CREATIVE MODE : ON",
      message: "PLAY YOUR WAY",
      sub: "MUSIC / ART / IDEAS / PEOPLE"
    },
    {
      prefix: "CONNECTION ESTABLISHED",
      message: "世代をこえて。",
      sub: "EVERYONE HAS A PART TO PLAY."
    },
    {
      prefix: "NEW PLAYER DETECTED",
      message: "次の主役は、あなた。",
      sub: "THERE IS A PLACE FOR YOU."
    },
    {
      prefix: "SIGNAL FROM OKAZAKI",
      message: "岡崎から、未来へ。",
      sub: "LET'S MAKE SOMETHING TOGETHER."
    }
  ];

  let slideIndex = 0;
  let billboardTimer = null;
  let progressTimer = null;
  let isPaused = false;
  let isHoveringBillboard = false;
  let isFocusOnBillboard = false;
  let progressStart = 0;
  let progressElapsed = 0;

  const slideDuration = 7000;
  const progressStep = 100;

  function setCounter() {
    if (!counter) return;
    counter.textContent =
      String(slideIndex + 1).padStart(2, "0") +
      " / " +
      String(slides.length).padStart(2, "0");
  }

  function clearBillboardTimers() {
    if (billboardTimer) clearTimeout(billboardTimer);
    if (progressTimer) clearInterval(progressTimer);
    billboardTimer = null;
    progressTimer = null;
  }

  function stopProgress() {
    if (progressTimer) clearInterval(progressTimer);
    progressTimer = null;
    if (progressBar) {
      progressBar.style.width = "0%";
      progressBar.classList.remove("is-running");
    }
  }

  function startProgress(remaining) {
    stopProgress();

    if (!progressBar || shouldReduceMotion() || isPaused ||
        isHoveringBillboard || isFocusOnBillboard) {
      return;
    }

    const duration = Math.max(remaining, 500);
    const startedAt = performance.now();

    progressBar.style.width = "0%";

    progressTimer = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const percent = Math.min(100, (elapsed / duration) * 100);
      progressBar.style.width = percent + "%";

      if (percent >= 100) {
        clearInterval(progressTimer);
        progressTimer = null;
      }
    }, progressStep);
  }

  function shouldBillboardAutoPlay() {
    return !isPaused &&
      !isHoveringBillboard &&
      !isFocusOnBillboard &&
      !shouldReduceMotion();
  }

  function scheduleNextSlide(remaining = slideDuration) {
    clearBillboardTimers();

    if (!shouldBillboardAutoPlay()) {
      return;
    }

    progressStart = performance.now();
    startProgress(remaining);

    billboardTimer = setTimeout(() => {
      showSlide(slideIndex + 1, true);
    }, remaining);
  }

  function renderSlide() {
    const slide = slides[slideIndex];

    if (!slide || !message || !prefix || !sub) return;

    prefix.textContent = slide.prefix;
    message.textContent = slide.message;
    sub.textContent = slide.sub;
    setCounter();

    // Short glitch effect, omitted when reduced motion is enabled.
    message.classList.remove("is-glitching");

    if (!shouldReduceMotion()) {
      // Restart the CSS animation without changing the displayed message.
      void message.offsetWidth;
      message.classList.add("is-glitching");
    }

    if (boardHint) {
      boardHint.textContent = shouldReduceMotion()
        ? "USE ARROWS OR CLICK TO CHANGE"
        : "AUTO PLAY / CLICK TO CHANGE";
    }
  }

  function showSlide(index, autoAdvance = false) {
    slideIndex = (index + slides.length) % slides.length;
    renderSlide();
    progressElapsed = 0;

    if (autoAdvance) {
      scheduleNextSlide(slideDuration);
    } else {
      scheduleNextSlide(slideDuration);
    }
  }

  function syncBillboardMotion() {
    if (!billboard) return;

    clearBillboardTimers();

    if (shouldReduceMotion()) {
      stopProgress();
      return;
    }

    if (isPaused || isHoveringBillboard || isFocusOnBillboard) {
      stopProgress();
      return;
    }

    scheduleNextSlide(slideDuration);
  }

  function updatePauseButton() {
    if (!pauseButton) return;

    pauseButton.setAttribute("aria-pressed", String(isPaused));
    pauseButton.textContent = isPaused ? "PLAY" : "PAUSE";
  }

  if (billboard && message && prefix && sub) {
    renderSlide();
    syncBillboardMotion();

    billboard.addEventListener("click", () => {
      showSlide(slideIndex + 1);
    });

    if (nextButton) {
      nextButton.addEventListener("click", () => {
        showSlide(slideIndex + 1);
      });
    }

    if (prevButton) {
      prevButton.addEventListener("click", () => {
        showSlide(slideIndex - 1);
      });
    }

    if (pauseButton) {
      pauseButton.addEventListener("click", () => {
        isPaused = !isPaused;
        updatePauseButton();
        syncBillboardMotion();
      });
    }

    billboard.addEventListener("mouseenter", () => {
      isHoveringBillboard = true;
      syncBillboardMotion();
    });

    billboard.addEventListener("mouseleave", () => {
      isHoveringBillboard = false;
      syncBillboardMotion();
    });

    billboard.addEventListener("focus", () => {
      isFocusOnBillboard = true;
      syncBillboardMotion();
    });

    billboard.addEventListener("blur", () => {
      isFocusOnBillboard = false;
      syncBillboardMotion();
    });

    if (motionQuery && motionQuery.addEventListener) {
      motionQuery.addEventListener("change", () => {
        syncBillboardMotion();
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearBillboardTimers();
        stopProgress();
      } else {
        syncBillboardMotion();
      }
    });
  }

  /* -------------------------------
     Mobile navigation
  -------------------------------- */

  const menuToggle = $("#menuToggle");
  const siteNav = $("#siteNav");
  const menuLabel = $("#menuLabel");

  function closeMenu() {
    if (!menuToggle || !siteNav) return;
    menuToggle.setAttribute("aria-expanded", "false");
    siteNav.classList.remove("is-open");
    if (menuLabel) menuLabel.textContent = "MENU";
  }

  if (menuToggle && siteNav) {
    menuToggle.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";

      menuToggle.setAttribute("aria-expanded", String(open));
      siteNav.classList.toggle("is-open", open);

      if (menuLabel) {
        menuLabel.textContent = open ? "CLOSE" : "MENU";
      }
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });

    document.addEventListener("click", (event) => {
      if (!siteNav.contains(event.target) &&
          !menuToggle.contains(event.target)) {
        closeMenu();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 760) closeMenu();
    });
  }

  /* -------------------------------
     Back-to-top button
  -------------------------------- */

  const backToTop = $("#backToTop");

  function updateBackToTop() {
    if (!backToTop) return;
    backToTop.classList.toggle("is-visible", window.scrollY > 500);
  }

  window.addEventListener("scroll", updateBackToTop, { passive: true });
  updateBackToTop();

  if (backToTop) {
    backToTop.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: shouldReduceMotion() ? "auto" : "smooth"
      });
    });
  }

  /* -------------------------------
     Pause decorative motion on tab change
  -------------------------------- */

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      document.body.classList.add("page-hidden");
    } else {
      document.body.classList.remove("page-hidden");
    }
  });

  /* Initial application */
  applySettings();
  updatePauseButton();
})();
