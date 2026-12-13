                (() => {
  "use strict";

  const content = window.studyContent;
  const geometry = window.mapGeometry;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const svgNamespace = "http://www.w3.org/2000/svg";
  let currentLanguage = "en";
  let timelineExplorer;
  let mapExplorer;
  let storyCollection;
  let epigeneticsExplorer;

  function localized(item, key) {
    if (!item) return "";
    const localizedValue = currentLanguage === "ua" ? item[`${key}Ua`] : "";
    return localizedValue || item[key] || "";
  }

  function updateStaticLanguage(language) {
    currentLanguage = language;
    document.documentElement.lang = language === "ua" ? "uk" : "en";
    document.querySelectorAll("[data-ua]").forEach((element) => {
      if (!Object.prototype.hasOwnProperty.call(element.dataset, "en")) element.dataset.en = element.textContent;
      element.textContent = language === "ua" ? element.dataset.ua : element.dataset.en;
    });
    document.querySelectorAll("[data-ua-label]").forEach((element) => {
      if (!Object.prototype.hasOwnProperty.call(element.dataset, "enLabel")) element.dataset.enLabel = element.getAttribute("aria-label") || "";
      element.setAttribute("aria-label", language === "ua" ? element.dataset.uaLabel : element.dataset.enLabel);
    });
    document.querySelectorAll(".language-option").forEach((button) => {
      const active = button.dataset.language === language;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.title = language === "ua" ? "Голодомор | Інтерактивне дослідження" : "Holodomor | An interactive study";
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = language === "ua"
      ? "Інтерактивне дослідження Голодомору в радянській Україні з історичною мапою регіонів і добіркою джерел."
      : "An interactive study of the Holodomor in Soviet Ukraine, with a historical regional map and a developing source record.";
  }

  function animateUpdatedContent(element) {
    if (prefersReducedMotion.matches || typeof element.animate !== "function") return;
    element.getAnimations().forEach((animation) => animation.cancel());
    element.animate(
      [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
      { duration: 520, easing: "cubic-bezier(.25, .1, .25, 1)" }
    );
  }

  class MobileNavigation {
    constructor(button, nav) {
      this.button = button;
      this.nav = nav;
      button.addEventListener("click", () => this.setOpen(button.getAttribute("aria-expanded") !== "true"));
      nav.addEventListener("click", (event) => {
        if (event.target.closest("a")) this.setOpen(false);
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || this.button.getAttribute("aria-expanded") !== "true") return;
        const focusWasInMenu = this.nav.contains(document.activeElement);
        this.setOpen(false);
        if (focusWasInMenu) this.button.focus();
      });
      document.addEventListener("click", (event) => {
        if (!button.contains(event.target) && !nav.contains(event.target)) this.setOpen(false);
      });
      window.matchMedia("(min-width: 581px)").addEventListener("change", () => this.setOpen(false));
    }

    setOpen(open) {
      this.button.setAttribute("aria-expanded", String(open));
      this.button.querySelector(".menu-label").textContent = currentLanguage === "ua"
        ? (open ? "Закрити" : "Меню")
        : (open ? "Close" : "Menu");
      this.nav.classList.toggle("is-open", open);
    }
  }

  class TimelineExplorer {
    constructor(tabs, panel, entries) {
      this.tabs = tabs;
      this.panel = panel;
      this.entries = entries;
      this.activeIndex = -1;
      this.renderTabs();
      tabs.addEventListener("click", (event) => {
        const tab = event.target.closest(".timeline-tab");
        if (tab) this.select(Number(tab.dataset.index));
      });
      tabs.addEventListener("keydown", (event) => this.onKeydown(event));
      this.select(Math.max(0, entries.findIndex((entry) => entry.year === "1932")), false);
    }

    renderTabs() {
      const fragment = document.createDocumentFragment();
      this.entries.forEach((entry, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.id = `timeline-tab-${index}`;
        button.className = "timeline-tab";
        button.dataset.index = String(index);
        button.setAttribute("role", "tab");
        button.setAttribute("aria-controls", this.panel.id);
        button.setAttribute("aria-selected", "false");
        button.tabIndex = -1;
        const year = document.createElement("span");
        year.className = "timeline-tab-year";
        year.textContent = entry.year;
        const label = document.createElement("span");
        label.className = "timeline-tab-label";
        label.textContent = localized(entry, "label");
        const arrow = document.createElement("span");
        arrow.className = "timeline-tab-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";
        button.append(year, label, arrow);
        fragment.append(button);
      });
      this.tabs.replaceChildren(fragment);
    }

    onKeydown(event) {
      const tab = event.target.closest(".timeline-tab");
      if (!tab) return;
      const index = Number(tab.dataset.index);
      let next = index;
      const twoColumnGrid = window.matchMedia("(min-width: 341px) and (max-width: 760px)").matches;
      if (event.key === "ArrowRight") next = (index + 1) % this.entries.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + this.entries.length) % this.entries.length;
      else if (event.key === "ArrowDown") next = (index + (twoColumnGrid ? 2 : 1)) % this.entries.length;
      else if (event.key === "ArrowUp") next = (index - (twoColumnGrid ? 2 : 1) + this.entries.length) % this.entries.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = this.entries.length - 1;
      else return;
      event.preventDefault();
      this.select(next);
      this.tabs.querySelector(`[data-index="${next}"]`).focus();
    }

    select(index, animate = true) {
      if (!this.entries[index] || index === this.activeIndex) return;
      this.activeIndex = index;
      const entry = this.entries[index];
      this.tabs.querySelectorAll(".timeline-tab").forEach((button) => {
        const selected = Number(button.dataset.index) === index;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
      });
      this.panel.setAttribute("aria-labelledby", `timeline-tab-${index}`);
      document.querySelector("#timeline-year").textContent = entry.year;
      document.querySelector("#timeline-heading").textContent = localized(entry, "heading");
      document.querySelector("#timeline-description").textContent = localized(entry, "description");
      if (animate) animateUpdatedContent(this.panel);
    }

    setLanguage() {
      const active = this.activeIndex;
      this.activeIndex = -1;
      this.renderTabs();
      this.select(active, false);
    }
  }

  class HistoricalMapExplorer {
    constructor(svg, buttons, regions, data) {
      this.svg = svg;
      this.buttons = buttons;
      this.regions = regions;
      this.geometry = data;
      this.activeId = null;
      this.shapeById = new Map();
      this.labelById = new Map();
      this.renderMap();
      this.renderButtons();
      this.bindEvents();
      this.select("kyiv", false);
    }

    renderMap() {
      const shapes = new Map(this.geometry.regions.map((region) => [region.id, region]));
      this.svg.setAttribute("viewBox", this.geometry.viewBox);
      this.svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

      const areaLayer = document.createElementNS(svgNamespace, "g");
      const labelLayer = document.createElementNS(svgNamespace, "g");
      const cityLayer = document.createElementNS(svgNamespace, "g");
      cityLayer.setAttribute("class", "map-cities");
      this.regions.forEach((region, index) => {
        const shape = shapes.get(region.id);
        if (!shape) return;
        const path = document.createElementNS(svgNamespace, "path");
        path.setAttribute("d", shape.path);
        path.setAttribute("fill-rule", "evenodd");
        path.setAttribute("class", "map-area");
        path.setAttribute("data-region", region.id);
        path.setAttribute("role", "button");
        path.setAttribute("tabindex", index === 0 ? "0" : "-1");
        path.setAttribute("focusable", "true");
        path.setAttribute("aria-label", `${localized(region, "name")}, ${index + 1} ${currentLanguage === "ua" ? "з" : "of"} ${this.regions.length}`);
        path.setAttribute("aria-pressed", "false");
        path.setAttribute("data-selected", "false");
        areaLayer.append(path);
        this.shapeById.set(region.id, path);

        if (region.id === "moldavian-assr") return;
        const label = document.createElementNS(svgNamespace, "text");
        label.setAttribute("x", shape.labelX);
        label.setAttribute("y", shape.labelY);
        label.setAttribute("class", "map-area-label");
        label.setAttribute("data-selected", "false");
        label.textContent = localized(region, "shortName");
        labelLayer.append(label);
        this.labelById.set(region.id, label);
      });
      const outline = document.createElementNS(svgNamespace, "path");
      outline.setAttribute("d", this.geometry.outlinePath);
      outline.setAttribute("fill-rule", "evenodd");
      outline.setAttribute("class", "map-outline");
      const moldavian = shapes.get("moldavian-assr");
      const callout = document.createElementNS(svgNamespace, "g");
      callout.setAttribute("class", "map-callout");
      callout.setAttribute("data-selected", "false");
      const leader = document.createElementNS(svgNamespace, "path");
      leader.setAttribute("d", `M ${moldavian.labelX} ${moldavian.labelY} L 170 619`);
      const marker = document.createElementNS(svgNamespace, "circle");
      marker.setAttribute("cx", moldavian.labelX);
      marker.setAttribute("cy", moldavian.labelY);
      marker.setAttribute("r", "3.5");
      const calloutText = document.createElementNS(svgNamespace, "text");
      calloutText.setAttribute("x", "166");
      calloutText.setAttribute("y", "643");
      calloutText.textContent = currentLanguage === "ua" ? "Молдавська АМСРР" : "Moldavian ASSR";
      callout.append(leader, marker, calloutText);
      this.labelById.set("moldavian-assr", callout);
      const cities = [
        { name: "Kyiv", nameUa: "Київ", region: "kyiv", lon: 30.537689888190172, lat: 50.452001432121264, side: "left" },
        { name: "Vinnytsia", nameUa: "Вінниця", region: "vinnytsia", lon: 28.480283134953275, lat: 49.23302169207269, side: "left" },
        { name: "Chernihiv", nameUa: "Чернігів", region: "chernihiv", lon: 31.305909990232966, lat: 51.49157252756929, side: "right" },
        { name: "Odesa", nameUa: "Одеса", region: "odesa", lon: 30.743279184780015, lat: 46.4876055913641, side: "left" },
        { name: "Dnipropetrovsk", nameUa: "Дніпропетровськ", region: "dnipropetrovsk", lon: 35.036619075404985, lat: 48.47089600547391, side: "right" },
        { name: "Kharkiv", nameUa: "Харків", region: "kharkiv", lon: 36.216204354533, lat: 49.9649640722144, side: "left" },
        { name: "Stalino", nameUa: "Сталіно", region: "donetsk", lon: 37.78238077070674, lat: 47.98037816888526, side: "left" },
        { name: "Tiraspol", nameUa: "Тираспіль", region: "moldavian-assr", lon: 29.622502325803474, lat: 46.83634399084754, side: "left" }
      ];
      const [west, south, east, north] = this.geometry.geographicExtent;
      const mapBounds = { left: 24, top: 24.1, right: 1040.4, bottom: 731.1 };
      const scale = (mapBounds.right - mapBounds.left) / ((east - west) * Math.cos(49 * Math.PI / 180));
      cities.forEach((city) => {
        const x = mapBounds.left + (city.lon - west) * Math.cos(49 * Math.PI / 180) * scale;
        const y = mapBounds.top + (north - city.lat) * scale;
        const group = document.createElementNS(svgNamespace, "g");
        group.setAttribute("class", "map-city");
        group.setAttribute("data-region", city.region);
        group.setAttribute("data-selected", "false");
        const point = document.createElementNS(svgNamespace, "circle");
        point.setAttribute("cx", x.toFixed(2));
        point.setAttribute("cy", y.toFixed(2));
        point.setAttribute("r", "4.5");
        const label = document.createElementNS(svgNamespace, "text");
        label.setAttribute("x", (x + (city.side === "left" ? -9 : 9)).toFixed(2));
        label.setAttribute("y", (y + 5).toFixed(2));
        label.setAttribute("text-anchor", city.side === "left" ? "end" : "start");
        label.textContent = city.name;
        label.dataset.nameEn = city.name;
        label.dataset.nameUa = city.nameUa;
        group.append(point, label);
        cityLayer.append(group);
      });
      this.svg.append(areaLayer, outline, callout, labelLayer, cityLayer);
    }

    renderButtons() {
      const fragment = document.createDocumentFragment();
      this.regions.forEach((region) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "region-button";
        button.dataset.region = region.id;
        button.textContent = localized(region, "shortName");
        button.setAttribute("aria-label", currentLanguage === "ua" ? `Показати: ${localized(region, "name")}` : `Show ${localized(region, "name")}`);
        button.setAttribute("aria-pressed", "false");
        fragment.append(button);
      });
      this.buttons.replaceChildren(fragment);
    }

    setLanguage() {
      this.labelById.forEach((label, id) => {
        if (id === "moldavian-assr") {
          const calloutText = label.querySelector("text");
          if (calloutText) calloutText.textContent = currentLanguage === "ua" ? "Молдавська АМСРР" : "Moldavian ASSR";
          return;
        }
        const region = this.regions.find((entry) => entry.id === id);
        if (region) label.textContent = localized(region, "shortName");
      });
      this.shapeById.forEach((shape, id) => {
        const region = this.regions.find((entry) => entry.id === id);
        if (region) shape.setAttribute("aria-label", `${localized(region, "name")}, ${this.regions.indexOf(region) + 1} ${currentLanguage === "ua" ? "з" : "of"} ${this.regions.length}`);
      });
      this.buttons.querySelectorAll(".region-button").forEach((button) => {
        const region = this.regions.find((entry) => entry.id === button.dataset.region);
        if (!region) return;
        button.textContent = localized(region, "shortName");
        button.setAttribute("aria-label", currentLanguage === "ua" ? `Показати: ${localized(region, "name")}` : `Show ${localized(region, "name")}`);
      });
      this.svg.querySelectorAll(".map-city text").forEach((label) => {
        label.textContent = currentLanguage === "ua" ? label.dataset.nameUa : label.dataset.nameEn;
      });
      const active = this.activeId;
      this.activeId = null;
      this.select(active || "kyiv", false);
    }

    bindEvents() {
      this.svg.addEventListener("click", (event) => {
        const area = event.target.closest(".map-area");
        if (!area) return;
        this.select(area.dataset.region);
        if (window.matchMedia("(max-width: 760px)").matches) {
          document.querySelector("#map-detail-content").scrollIntoView({
            behavior: prefersReducedMotion.matches ? "auto" : "smooth",
            block: "nearest"
          });
        }
      });
      this.svg.addEventListener("keydown", (event) => {
        const area = event.target.closest(".map-area");
        if (!area) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this.select(area.dataset.region);
          return;
        }
        const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (offset === undefined) return;
        event.preventDefault();
        const current = this.regions.findIndex((region) => region.id === area.dataset.region);
        const next = this.regions[(current + offset + this.regions.length) % this.regions.length];
        this.select(next.id);
        this.shapeById.get(next.id)?.focus();
      });
      this.buttons.addEventListener("click", (event) => {
        const button = event.target.closest(".region-button");
        if (button) this.select(button.dataset.region);
      });
    }

    select(id, animate = true) {
      const region = this.regions.find((entry) => entry.id === id);
      if (!region || id === this.activeId) return;
      this.activeId = id;
      this.shapeById.forEach((shape, regionId) => {
        const selected = regionId === id;
        shape.setAttribute("aria-pressed", String(selected));
        shape.setAttribute("data-selected", String(selected));
        shape.setAttribute("tabindex", selected ? "0" : "-1");
      });
      this.labelById.forEach((label, regionId) => label.setAttribute("data-selected", String(regionId === id)));
      this.svg.querySelectorAll(".map-city").forEach((city) => {
        city.setAttribute("data-selected", String(city.dataset.region === id));
      });
      this.buttons.querySelectorAll(".region-button").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.region === id));
      });
      document.querySelector("#region-name").textContent = localized(region, "shortName");
      document.querySelector("#region-type").textContent = localized(region, "type");
      document.querySelector("#region-note").textContent = localized(region, "note");
      if (animate) animateUpdatedContent(document.querySelector("#map-detail-content"));
    }
  }

  class StoryCollection {
    constructor(stories) {
      this.position = 0;
      this.stories = stories;
      this.previous = document.querySelector("#story-previous");
      this.next = document.querySelector("#story-next");
      this.previous.addEventListener("click", () => this.move(-1));
      this.next.addEventListener("click", () => this.move(1));
      this.render();
    }

    move(direction) {
      if (this.stories.length < 2) return;
      this.position = (this.position + direction + this.stories.length) % this.stories.length;
      this.render();
    }

    render() {
      const story = this.stories[this.position] || {};
      const cardNumber = String(this.position + 1).padStart(2, "0");
      const cardCount = String(this.stories.length).padStart(2, "0");
      document.querySelector("#story-slot").textContent = currentLanguage === "ua" ? `Історія ${cardNumber}` : `Story ${cardNumber}`;
      document.querySelector("#story-position").textContent = `${cardNumber} / ${cardCount}`;
      this.previous.disabled = this.stories.length < 2;
      this.next.disabled = this.stories.length < 2;
      const heading = localized(story, "heading");
      const excerpt = localized(story, "excerpt");
      document.querySelector("#story-heading").textContent = heading || (currentLanguage === "ua" ? "Історія з життя" : "Story from life");
      document.querySelector("#story-excerpt").textContent = excerpt ? `“${excerpt}”` : (currentLanguage === "ua" ? "Додайте сюди цитату з посиланням на джерело в content.js." : "Add a cited story excerpt to this card in content.js.");
      document.querySelector("#story-person").textContent = localized(story, "person") || "—";
      document.querySelector("#story-age").textContent = localized(story, "age") || "—";
      document.querySelector("#story-origin").textContent = localized(story, "origin") || "—";
      document.querySelector("#story-date").textContent = localized(story, "dateWritten") || "—";
      document.querySelector("#story-source").textContent = localized(story, "source") || "—";
      const sourceLink = document.querySelector("#story-source-link");
      const sourceUrl = localized(story, "sourceUrl");
      sourceLink.hidden = !/^https?:\/\//i.test(sourceUrl || "");
      if (!sourceLink.hidden) sourceLink.href = sourceUrl;
    }

    setLanguage() { this.render(); }
  }

  class EpigeneticsExplorer {
    constructor(tabs, panel, topics) {
      this.tabs = tabs;
      this.panel = panel;
      this.topics = topics;
      this.activeIndex = -1;
      this.renderTabs();
      tabs.addEventListener("click", (event) => {
        const tab = event.target.closest(".epigenetics-tab");
        if (tab) this.select(Number(tab.dataset.index));
      });
      tabs.addEventListener("keydown", (event) => this.onKeydown(event));
      this.select(0, false);
    }

    renderTabs() {
      const fragment = document.createDocumentFragment();
      this.topics.forEach((topic, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.id = `epigenetics-tab-${index}`;
        button.className = "epigenetics-tab";
        button.dataset.index = String(index);
        button.setAttribute("role", "tab");
        button.setAttribute("aria-controls", this.panel.id);
        button.setAttribute("aria-selected", "false");
        button.tabIndex = -1;
        button.textContent = localized(topic, "label");
        fragment.append(button);
      });
      this.tabs.replaceChildren(fragment);
    }

    onKeydown(event) {
      const tab = event.target.closest(".epigenetics-tab");
      if (!tab) return;
      const current = Number(tab.dataset.index);
      let next = current;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % this.topics.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + this.topics.length) % this.topics.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = this.topics.length - 1;
      else return;
      event.preventDefault();
      this.select(next);
      this.tabs.querySelector(`[data-index="${next}"]`).focus();
    }

    select(index, animate = true) {
      if (!this.topics[index] || index === this.activeIndex) return;
      this.activeIndex = index;
      const topic = this.topics[index];
      this.tabs.querySelectorAll(".epigenetics-tab").forEach((button) => {
        const selected = Number(button.dataset.index) === index;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
      });
      this.panel.setAttribute("aria-labelledby", `epigenetics-tab-${index}`);
      document.querySelector("#epigenetics-heading").textContent = localized(topic, "heading");
      const copy = document.querySelector("#epigenetics-copy");
      copy.replaceChildren(...localized(topic, "paragraphs").map((text) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = text;
        return paragraph;
      }));
      const sources = document.querySelector("#epigenetics-sources");
      sources.replaceChildren(...topic.sources.map((source) => {
        const link = document.createElement("a");
        link.href = source.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `${localized(source, "label")} ↗`;
        return link;
      }));
      if (animate) animateUpdatedContent(this.panel);
    }

    setLanguage() {
      const active = this.activeIndex;
      this.activeIndex = -1;
      this.renderTabs();
      this.select(active, false);
    }
  }

  function installSectionReveals() {
    if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("motion-ready");
    const observer = new IntersectionObserver((entries, activeObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        activeObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach((element) => observer.observe(element));
  }

  function installCurrentSection() {
    const navLinks = [...document.querySelectorAll(".site-nav a")];
    const sections = navLinks.map((link) => document.getElementById(link.hash.slice(1)));
    let queued = false;
    const update = () => {
      queued = false;
      const readingLine = window.innerHeight * 0.4;
      let activeIndex = -1;
      sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top <= readingLine) activeIndex = index;
      });
      navLinks.forEach((link, index) => {
        if (index === activeIndex) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };
    const schedule = () => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
  }

  if (!content || !geometry) return;
  const mobileNavigation = new MobileNavigation(document.querySelector(".menu-toggle"), document.querySelector("#site-nav"));
  timelineExplorer = new TimelineExplorer(document.querySelector("#timeline-tabs"), document.querySelector("#timeline-detail"), content.timeline);
  mapExplorer = new HistoricalMapExplorer(document.querySelector("#historical-map"), document.querySelector("#region-buttons"), content.regions, geometry);
  storyCollection = new StoryCollection(content.stories);
  epigeneticsExplorer = new EpigeneticsExplorer(document.querySelector("#epigenetics-tabs"), document.querySelector("#epigenetics-panel"), content.epigenetics);
  document.querySelectorAll(".language-option").forEach((button) => {
    button.addEventListener("click", () => {
      const language = button.dataset.language;
      if (language === currentLanguage) return;
      updateStaticLanguage(language);
      timelineExplorer.setLanguage();
      mapExplorer.setLanguage();
      storyCollection.setLanguage();
      epigeneticsExplorer.setLanguage();
      mobileNavigation.setOpen(document.querySelector(".menu-toggle").getAttribute("aria-expanded") === "true");
    });
  });
  installSectionReveals();
  installCurrentSection();
})();
