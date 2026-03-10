/* ========================================
   Mountain States Mechanical - Site Effects
   Particles, Weather, Ambient Animations
   ======================================== */

(function() {
  'use strict';

  // Skip all effects if user prefers reduced motion
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // ========== PARTICLE SYSTEM ==========
  function initParticles() {
    // Find the first .bg-primary section that's large enough (hero)
    const heroSections = document.querySelectorAll('section.bg-primary, .bg-primary');
    let heroEl = null;

    for (const el of heroSections) {
      if (el.offsetHeight > 200 && el.tagName !== 'DIV' || el.querySelector('h1')) {
        heroEl = el;
        break;
      }
    }

    if (!heroEl) return;

    // Make hero relative for canvas positioning
    const style = window.getComputedStyle(heroEl);
    if (style.position === 'static') {
      heroEl.style.position = 'relative';
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'particle-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    heroEl.insertBefore(canvas, heroEl.firstChild);

    const ctx = canvas.getContext('2d');
    let particles = [];
    let animFrame;
    let width, height;

    function resize() {
      width = heroEl.offsetWidth;
      height = heroEl.offsetHeight;
      canvas.width = width;
      canvas.height = height;
    }

    // Global color cycle: 0 = cool blue, 1 = warm amber. 60s full cycle.
    var colorCycleStart = Date.now();
    var colorCycleDuration = 60000; // 60 seconds per full cycle

    function getColorMix() {
      var elapsed = (Date.now() - colorCycleStart) % colorCycleDuration;
      // Smooth sine wave: 0 to 1 to 0
      return (Math.sin((elapsed / colorCycleDuration) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
    }

    function createParticle() {
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 2.5 + 0.5,
        speedX: (Math.random() - 0.5) * 0.3,
        speedY: (Math.random() - 0.5) * 0.3,
        baseSpeedY: Math.random() * 0.3 + 0.1,
        opacity: Math.random() * 0.3 + 0.05,
        // Each particle has its own phase offset for organic feel
        phaseOffset: Math.random() * Math.PI * 2,
        drift: Math.random() * Math.PI * 2,
        driftSpeed: Math.random() * 0.005 + 0.002,
      };
    }

    function initParticleArray() {
      const count = Math.min(Math.floor((width * height) / 12000), 60);
      particles = [];
      for (let i = 0; i < count; i++) {
        particles.push(createParticle());
      }
    }

    function animate() {
      ctx.clearRect(0, 0, width, height);

      // Global mix: 0 = cool (blue/white), 1 = warm (amber/orange)
      var mix = getColorMix();

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Each particle blends at its own offset for organic staggering
        var pMix = (Math.sin(((Date.now() - colorCycleStart) / colorCycleDuration) * Math.PI * 2 - Math.PI / 2 + p.phaseOffset) + 1) / 2;

        // Interpolate between cool and warm
        // Cool: hue ~200-220, sat 30, light 85-100
        // Warm: hue ~20-40, sat 60-70, light 70-85
        var hue = 200 + pMix * (-180); // 200 -> 20
        if (hue < 0) hue += 360;
        var sat = 30 + pMix * 35; // 30 -> 65
        var light = 88 - pMix * 15; // 88 -> 73

        // Direction shifts too: cool = drift down (snow), warm = drift up (embers)
        var directionY = (1 - pMix) * p.baseSpeedY - pMix * p.baseSpeedY;

        p.drift += p.driftSpeed;
        p.x += p.speedX + Math.sin(p.drift) * 0.2;
        p.y += directionY;

        // Wrap around
        if (p.y > height + 10) p.y = -10;
        if (p.y < -10) p.y = height + 10;
        if (p.x > width + 10) p.x = -10;
        if (p.x < -10) p.x = width + 10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = 'hsla(' + hue + ', ' + sat + '%, ' + light + '%, ' + p.opacity + ')';
        ctx.fill();
      }

      animFrame = requestAnimationFrame(animate);
    }

    resize();
    initParticleArray();
    animate();

    let resizeTimer;
    window.addEventListener('resize', function() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function() {
        resize();
        initParticleArray();
      }, 250);
    });
  }


  // ========== WEATHER BANNER ==========
  function initWeather() {
    // Windsor, CO coordinates
    const lat = 40.4775;
    const lon = -104.9014;
    const apiUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FDenver';

    fetch(apiUrl)
      .then(function(r) { return r.json(); })
      .then(function(data) {
        if (!data.current) return;

        const temp = Math.round(data.current.temperature_2m);
        const weatherCode = data.current.weather_code;
        const windSpeed = Math.round(data.current.wind_speed_10m);

        // Store for particle system
        window.__msmWeatherTemp = temp;

        const weatherInfo = getWeatherInfo(weatherCode, temp);
        const hvacTip = getHVACTip(temp, weatherCode, windSpeed);

        renderWeatherBanner(temp, weatherInfo, hvacTip, windSpeed);
      })
      .catch(function() {
        // Silently fail, no banner shown
      });
  }

  function getWeatherInfo(code, temp) {
    // WMO weather codes
    var icon, desc;
    if (code === 0) { icon = '\u2600\uFE0F'; desc = 'Clear'; }
    else if (code <= 3) { icon = '\u26C5'; desc = 'Partly Cloudy'; }
    else if (code <= 49) { icon = '\u2601\uFE0F'; desc = 'Cloudy'; }
    else if (code <= 59) { icon = '\uD83C\uDF27\uFE0F'; desc = 'Drizzle'; }
    else if (code <= 69) { icon = '\uD83C\uDF27\uFE0F'; desc = 'Rain'; }
    else if (code <= 79) { icon = '\u2744\uFE0F'; desc = 'Snow'; }
    else if (code <= 84) { icon = '\uD83C\uDF27\uFE0F'; desc = 'Showers'; }
    else if (code <= 86) { icon = '\u2744\uFE0F'; desc = 'Snow Showers'; }
    else if (code <= 99) { icon = '\u26A1'; desc = 'Thunderstorm'; }
    else { icon = '\uD83C\uDF24\uFE0F'; desc = 'Fair'; }
    return { icon: icon, desc: desc };
  }

  function getHVACTip(temp, code, wind) {
    if (temp <= 10) {
      return {
        text: 'Extreme cold warning. Make sure your furnace is running. Protect exposed pipes.',
        type: 'freeze',
        cta: 'Emergency Furnace Help',
        href: 'emergency.html'
      };
    }
    if (temp <= 32) {
      return {
        text: 'Freezing temps in Windsor. Is your heating system ready?',
        type: 'freeze',
        cta: 'Schedule Furnace Check',
        href: 'furnace-repair.html'
      };
    }
    if (temp <= 50) {
      return {
        text: 'Chilly out there. A furnace tune-up keeps you warm and saves energy.',
        type: 'mild',
        cta: 'Book Maintenance',
        href: 'hvac-maintenance.html'
      };
    }
    if (temp <= 75) {
      return {
        text: 'Great day in Northern Colorado. Perfect time for HVAC maintenance.',
        type: 'mild',
        cta: 'Schedule Tune-Up',
        href: 'hvac-maintenance.html'
      };
    }
    if (temp <= 90) {
      return {
        text: 'Warming up. Make sure your AC is ready for the heat.',
        type: 'mild',
        cta: 'AC Check-Up',
        href: 'ac-repair.html'
      };
    }
    return {
      text: 'Extreme heat. Your AC working overtime? We can help.',
      type: 'heat',
      cta: 'Emergency AC Service',
      href: 'ac-repair.html'
    };
  }

  function renderWeatherBanner(temp, weatherInfo, tip, windSpeed) {
    // Determine base path (for pages in subdirectories)
    var basePath = '';
    if (window.location.pathname.indexOf('/blog/') !== -1 || window.location.pathname.indexOf('/locations/') !== -1) {
      basePath = '../';
    }

    var banner = document.createElement('div');
    banner.className = 'weather-banner weather-loading';
    banner.id = 'weather-banner';

    banner.innerHTML = '<div class="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between flex-wrap gap-2">' +
      '<div class="flex items-center gap-3 text-white text-sm">' +
        '<span class="weather-icon text-lg">' + weatherInfo.icon + '</span>' +
        '<span class="temp-display font-bold text-base">' + temp + '\u00B0F</span>' +
        '<span class="text-blue-300 hidden sm:inline">' + weatherInfo.desc + '</span>' +
        '<span class="text-blue-400 hidden md:inline">Wind: ' + windSpeed + ' mph</span>' +
        '<span class="text-blue-300/60 hidden sm:inline mx-1">|</span>' +
        '<span class="text-blue-200 text-xs sm:text-sm">' + tip.text + '</span>' +
      '</div>' +
      '<a href="' + basePath + tip.href + '" class="text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-full transition whitespace-nowrap ' +
        (tip.type === 'freeze' ? 'bg-accent/20 text-accent hover:bg-accent/30' :
         tip.type === 'heat' ? 'bg-cta/20 text-orange-300 hover:bg-cta/30' :
         'bg-white/10 text-blue-200 hover:bg-white/20') + '">' +
        tip.cta +
      '</a>' +
    '</div>';

    // Insert after the top bar (first .bg-primary div)
    var topBar = document.querySelector('.bg-primary');
    if (topBar && topBar.parentNode) {
      topBar.parentNode.insertBefore(banner, topBar.nextSibling);
      // Trigger animation
      requestAnimationFrame(function() {
        banner.classList.remove('weather-loading');
        banner.classList.add('weather-loaded');
      });
    }
  }


  // ========== GET NOTIFIED SIGNUP ==========
  function initNotifySignup() {
    // Find the CTA banner section (the one before the footer)
    var ctaSections = document.querySelectorAll('section.bg-accent');
    var ctaSection = ctaSections[ctaSections.length - 1];
    if (!ctaSection) return;

    var basePath = '';
    if (window.location.pathname.indexOf('/blog/') !== -1 || window.location.pathname.indexOf('/locations/') !== -1) {
      basePath = '../';
    }

    var notify = document.createElement('section');
    notify.className = 'notify-section bg-primary py-12';
    notify.innerHTML = '<div class="max-w-4xl mx-auto px-4 text-center relative z-10">' +
      '<div class="flex items-center justify-center gap-2 mb-3">' +
        '<svg class="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>' +
        '<span class="text-accent font-semibold text-sm uppercase tracking-wider">Stay Ahead of the Weather</span>' +
      '</div>' +
      '<h2 class="font-heading text-2xl md:text-3xl font-extrabold text-white mb-3">Get Seasonal HVAC Alerts</h2>' +
      '<p class="text-blue-200 mb-6 max-w-xl mx-auto">Pre-freeze warnings, filter change reminders, and tune-up season alerts for Northern Colorado homeowners. Free, useful, no spam.</p>' +
      '<form class="flex flex-col sm:flex-row gap-3 max-w-md mx-auto" onsubmit="return handleNotifySubmit(event)">' +
        '<input type="email" required placeholder="Your email address" class="flex-1 px-4 py-3 rounded-lg text-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-accent" />' +
        '<button type="submit" class="bg-cta hover:bg-cta-hover text-white px-6 py-3 rounded-lg font-bold text-sm transition whitespace-nowrap">Get Alerts</button>' +
      '</form>' +
      '<p class="text-blue-400 text-xs mt-3">We respect your privacy. Unsubscribe anytime.</p>' +
    '</div>';

    // Insert before the CTA banner
    ctaSection.parentNode.insertBefore(notify, ctaSection);
  }

  // Simple form handler (shows confirmation, no backend yet)
  window.handleNotifySubmit = function(e) {
    e.preventDefault();
    var form = e.target;
    var email = form.querySelector('input[type="email"]').value;
    form.innerHTML = '<div class="text-accent font-semibold py-2"><svg class="w-6 h-6 inline-block mr-2 -mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>You are signed up! We will send seasonal HVAC alerts to ' + email + '</div>';
    return false;
  };


  // ========== INIT ==========
  function init() {
    initWeather();
    // Delay particles slightly so weather temp is available
    setTimeout(initParticles, 1500);
    initNotifySignup();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
