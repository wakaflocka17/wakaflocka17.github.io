/* Cal.com booking popup. The public booking link lives in config.yaml. */
(() => {
  const CAL_ORIGIN = "https://app.cal.com";
  const NAMESPACE = "website-booking";
  let sdkPromise;

  // Cal.com's embed queue: initialize the namespace while the SDK downloads.
  function loadCal() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      if (window.Cal?.ns?.[NAMESPACE]) {
        resolve(window.Cal.ns[NAMESPACE]);
        return;
      }

      const script = document.createElement("script");
      script.src = CAL_ORIGIN + "/embed/embed.js";
      script.async = true;

      if (!window.Cal) {
        window.Cal = function () {
          const cal = window.Cal;
          const args = arguments;
          if (args[0] === "init" && typeof args[1] === "string") {
            const namespace = args[1];
            cal.ns[namespace] ||= function () {
              cal.ns[namespace].q.push(arguments);
            };
            cal.ns[namespace].q ||= [];
            cal.ns[namespace].q.push(args);
            cal.q.push(["initNamespace", namespace]);
          } else {
            cal.q.push(args);
          }
        };
        window.Cal.q = [];
        window.Cal.ns = {};
        window.Cal.loaded = true;
      }

      window.Cal("init", NAMESPACE, { origin: CAL_ORIGIN });
      script.onload = () => resolve(window.Cal.ns[NAMESPACE]);
      script.onerror = () => reject(new Error("Cal.com embed failed to load."));
      document.head.appendChild(script);
    });
    return sdkPromise;
  }

  window.mountBooking = (cfg) => {
    const booking = cfg.profile?.booking;
    const container = document.getElementById("about");
    if (!container || !booking?.enabled || !booking.cal_link) return;

    // Accept a profile or event slug only, not an arbitrary external URL.
    const calLink = String(booking.cal_link).trim().replace(/^\/+|\/+$/g, "");
    if (!/^[\w-]+(?:\/[\w-]+)*$/.test(calLink)) return;

    const link = document.createElement("a");
    link.className = "booking-link";
    link.href = "https://cal.com/" + calLink; // Normal link if the widget fails.
    link.setAttribute("aria-haspopup", "dialog");
    link.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/>' +
      '<path d="M16 3v4M8 3v4M3 10h18"/></svg>';
    link.append(document.createTextNode(booking.label || "Schedule a meeting"));
    container.appendChild(link);

    let opening = false;
    link.addEventListener("click", async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      event.preventDefault();
      if (opening) return;
      opening = true;
      link.setAttribute("aria-busy", "true");
      try {
        const cal = await loadCal();
        if (typeof cal !== "function") throw new Error("Cal.com namespace unavailable.");
        const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
        const accent = cfg.site?.accent || "#4f46e5";
        cal("ui", {
          theme,
          cssVarsPerTheme: {
            light: { "cal-brand": accent },
            dark: { "cal-brand": accent }
          },
          hideEventTypeDetails: false,
          layout: "month_view"
        });
        cal("modal", {
          calLink,
          config: { theme, layout: "month_view", useSlotsViewOnSmallScreen: "true" }
        });
      } catch (error) {
        // Booking remains available even if a browser blocks the embed script.
        window.location.assign(link.href);
      } finally {
        opening = false;
        link.removeAttribute("aria-busy");
      }
    });
  };
})();
