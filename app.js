
"use strict";

// ======================================================
// 1. CONFIGURATION
// ======================================================

const STORAGE_KEY = "ewaste-segregation-items-v1";

const CATEGORY_NAMES = ["Repair", "Resale", "Recycle"];

const CONDITION_LABELS = {
  working: "Working",
  repair: "Needs repair",
  notworking: "Not working"
};

const TRACKING_STEPS = {
  Repair: [
    "Submitted",
    "Segregated",
    "Collected",
    "In repair",
    "Repaired"
  ],

  Resale: [
    "Submitted",
    "Segregated",
    "Collected",
    "Listed for resale",
    "Resold"
  ],

  Recycle: [
    "Submitted",
    "Segregated",
    "Collected",
    "At recycling centre",
    "Recycled"
  ]
};

// ======================================================
// 2. E-WASTE SEGREGATION
// ======================================================

function sortItem(type, condition) {
  if (type === "Battery") return "Recycle";
  if (condition === "working") return "Resale";
  if (condition === "repair") return "Repair";
  return "Recycle";
}

// ======================================================
// 3. LOCAL STORAGE
// ======================================================

function loadItems() {
  try {
    const value = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveItems(items) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(items)
  );
}

// ======================================================
// 4. TRACKING ID AND HISTORY
// ======================================================

function trackingCode(item) {
  return "EW-" + String(item.id)
    .replace(/-/g, "")
    .slice(0, 12)
    .toUpperCase();
}

function trackingHistory(item) {
  if (
    Array.isArray(item.trackingHistory) &&
    item.trackingHistory.length > 0
  ) {
    return item.trackingHistory;
  }

  // Previously submitted items are already segregated.
  return [
    {
      status: "Submitted",
      time: item.createdAt
    },
    {
      status: "Segregated",
      time: item.createdAt
    }
  ];
}

function currentStatus(item) {
  const history = trackingHistory(item);
  return history[history.length - 1].status;
}

function formatDate(time) {
  if (!time) return "Time not recorded";

  const date = new Date(time);

  return Number.isNaN(date.getTime())
    ? "Time not recorded"
    : date.toLocaleString();
}

// ======================================================
// 5. PHOTO PROCESSING
// ======================================================

function thumbnailFor(file) {
  return new Promise((resolve, reject) => {

    if (!file) {
      resolve("");
      return;
    }

    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file."));
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      reject(
        new Error("Please choose an image smaller than 10 MB.")
      );
      return;
    }

    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {

      URL.revokeObjectURL(objectUrl);

      try {

        const maxSide = 480;

        const factor = Math.min(
          1,
          maxSide / Math.max(
            image.naturalWidth,
            image.naturalHeight
          )
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(
          1,
          Math.round(image.naturalWidth * factor)
        );

        canvas.height = Math.max(
          1,
          Math.round(image.naturalHeight * factor)
        );

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Photo processing is not available.");
        }

        context.fillStyle = "#ffffff";

        context.fillRect(
          0, 0, canvas.width, canvas.height
        );

        context.drawImage(
          image, 0, 0, canvas.width, canvas.height
        );

        resolve(
          canvas.toDataURL("image/jpeg", 0.66)
        );

      } catch {
        reject(new Error("The photo could not be processed."));
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("That image could not be opened."));
    };

    image.src = objectUrl;
  });
}

// ======================================================
// 6. USER MESSAGES
// ======================================================

function showMessage(message, error = false) {
  const result = document.getElementById("result");

  result.textContent = message;
  result.classList.toggle("error", error);
}

// ======================================================
// 7. CREATE TRACKING INTERFACE
// ======================================================

const trackingPanel = document.createElement("section");

trackingPanel.id = "tracking";
trackingPanel.className = "container panel";

trackingPanel.style.cssText = `
  box-sizing: border-box;
  margin: 24px auto;
  padding: 24px;
  max-width: 1100px;
  width: calc(100% - 32px);
  background: #ffffff;
  color: #1f2937;
  border: 1px solid #d1d5db;
  border-radius: 16px;
  scroll-margin-top: 20px;
`;

trackingPanel.innerHTML = `
  <p style="
    color:#15803d;
    font-size:12px;
    font-weight:bold;
    letter-spacing:1px;
  ">
    03 / LIFECYCLE TRACKING
  </p>

  <h2 style="color:#166534; margin-top:8px;">
    📍 Track Your E-Waste
  </h2>

  <p style="color:#64748b;">
    Follow your electronic item from submission
    to its final destination.
  </p>

  <div style="margin:20px 0;">

    <label for="tracking-search"
      style="display:block; font-weight:bold; margin-bottom:8px;">
      Search by Tracking ID or Item Name
    </label>

    <input
      type="search"
      id="tracking-search"
      placeholder="Enter tracking ID or item name"
      style="
        box-sizing:border-box;
        width:100%;
        padding:12px;
        border:1px solid #cbd5e1;
        border-radius:8px;
      "
    >

  </div>

  <div style="margin-bottom:20px;">

    <label for="tracking-select"
      style="display:block; font-weight:bold; margin-bottom:8px;">
      Select an Item
    </label>

    <select id="tracking-select"
      style="
        box-sizing:border-box;
        width:100%;
        padding:12px;
        border:1px solid #cbd5e1;
        border-radius:8px;
      ">
    </select>

  </div>

  <div id="tracking-details" hidden>

    <div style="
      background:#f0fdf4;
      border:1px solid #bbf7d0;
      border-radius:12px;
      padding:20px;
      margin-bottom:20px;
    ">

      <small style="color:#64748b;">
        TRACKING ID
      </small>

      <h3 id="tracking-id" style="
        color:#166534;
        margin:8px 0;
        overflow-wrap:anywhere;
      "></h3>

      <p id="tracking-item"></p>

      <p id="tracking-category"></p>

      <p>
        Current Status:
        <strong id="tracking-status"
          style="color:#15803d;">
        </strong>
      </p>

    </div>

    <div style="margin-bottom:24px;">

      <div style="
        display:flex;
        justify-content:space-between;
        margin-bottom:8px;
      ">

        <strong>Journey Progress</strong>

        <strong id="tracking-percent"
          style="color:#15803d;">
          0%
        </strong>

      </div>

      <div style="
        background:#e5e7eb;
        height:14px;
        border-radius:20px;
        overflow:hidden;
      ">

        <div id="tracking-progress"
          role="progressbar"
          aria-label="Journey progress"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="0"
          style="
            width:0%;
            height:100%;
            background:#16a34a;
            border-radius:20px;
            transition:width 0.4s;
          ">
        </div>

      </div>

    </div>

    <h3 style="color:#166534;">
      Tracking Timeline
    </h3>

    <div id="tracking-history"></div>

    <button
      type="button"
      id="tracking-next"
      style="
        width:100%;
        padding:14px;
        margin-top:20px;
        background:#15803d;
        color:white;
        border:none;
        border-radius:8px;
        font-size:16px;
        font-weight:bold;
        cursor:pointer;
      ">
      Update Status
    </button>

  </div>

  <p id="tracking-message"
    role="status"
    style="font-weight:bold; margin-top:16px;">
  </p>

  <p style="
    font-size:12px;
    color:#64748b;
    margin-top:20px;
  ">
    Prototype: Status updates are manual and
    stored locally in this browser.
  </p>
`;

// Insert the tracking section into the existing website.

const notice = document.querySelector(".notice");

if (notice) {
  notice.before(trackingPanel);
} else {
  const footer = document.querySelector("footer");

  if (footer) {
    footer.before(trackingPanel);
  } else {
    (document.querySelector("main") || document.body)
      .append(trackingPanel);
  }
}

const trackingSelect =
  document.getElementById("tracking-select");

const trackingSearch =
  document.getElementById("tracking-search");

const trackingNext =
  document.getElementById("tracking-next");

const trackingMessage =
  document.getElementById("tracking-message");

// ======================================================
// 8. DISPLAY AVAILABLE TRACKING ITEMS
// ======================================================

function renderTracking(preferredId) {

  const selected = preferredId || trackingSelect.value;

  const query = trackingSearch.value
    .trim()
    .toLowerCase();

  const items = loadItems().filter(item => {

    const searchable = [
      trackingCode(item),
      item.type,
      item.category,
      currentStatus(item)
    ].join(" ").toLowerCase();

    return searchable.includes(query);
  });

  trackingSelect.replaceChildren();

  if (items.length === 0) {

    trackingSelect.add(
      new Option(
        query ? "No matching items" : "No items submitted yet",
        ""
      )
    );

    trackingSelect.disabled = true;

  } else {

    trackingSelect.disabled = false;

    for (const item of items) {

      trackingSelect.add(
        new Option(
          trackingCode(item) +
          " — " + item.type +
          " (" + item.category + ")",
          item.id
        )
      );

    }

    if (items.some(item => item.id === selected)) {
      trackingSelect.value = selected;
    }
  }

  showTracking();
}

// ======================================================
// 9. DISPLAY TRACKING TIMELINE
// ======================================================

function showTracking() {

  const item = loadItems().find(
    item => item.id === trackingSelect.value
  );

  const details =
    document.getElementById("tracking-details");

  details.hidden = !item;

  if (!item) return;

  const steps = TRACKING_STEPS[item.category];

  if (!steps) {
    details.hidden = true;
    return;
  }

  const history = trackingHistory(item);

  const completed = Math.min(
    history.length,
    steps.length
  );

  const percentage = Math.round(
    (completed / steps.length) * 100
  );

  document.getElementById("tracking-id").textContent =
    trackingCode(item);

  document.getElementById("tracking-item").textContent =
    "Item: " + item.type;

  document.getElementById("tracking-category").textContent =
    "Category: " + item.category;

  document.getElementById("tracking-status").textContent =
    currentStatus(item);

  document.getElementById("tracking-percent").textContent =
    percentage + "%";

  const progress =
    document.getElementById("tracking-progress");

  progress.style.width = percentage + "%";

  progress.setAttribute(
    "aria-valuenow",
    String(percentage)
  );

  const timeline =
    document.getElementById("tracking-history");

  timeline.replaceChildren();

  steps.forEach((step, index) => {

    const event = history[index];

    const isCompleted = index < completed;

    const isCurrent = index === completed - 1;

    const row = document.createElement("div");

    row.style.cssText = `
      display:flex;
      align-items:flex-start;
      gap:14px;
      padding:16px 0;
      border-bottom:1px solid #e5e7eb;
    `;

    const circle = document.createElement("div");

    circle.style.cssText = `
      width:34px;
      height:34px;
      flex-shrink:0;
      border-radius:50%;
      display:flex;
      align-items:center;
      justify-content:center;
      font-weight:bold;
      background:${isCompleted ? "#16a34a" : "#e5e7eb"};
      color:${isCompleted ? "#ffffff" : "#64748b"};
    `;

    circle.textContent =
      isCompleted ? "✓" : String(index + 1);

    const content = document.createElement("div");

    const title = document.createElement("strong");

    title.textContent =
      step + (isCurrent ? " — Current Status" : "");

    title.style.color =
      isCompleted ? "#166534" : "#64748b";

    const date = document.createElement("div");

    date.style.cssText = `
      font-size:13px;
      color:#64748b;
      margin-top:5px;
    `;

    date.textContent = event
      ? formatDate(event.time)
      : "Pending";

    content.append(title, date);

    row.append(circle, content);

    timeline.append(row);

  });

  const complete = completed >= steps.length;

  trackingNext.disabled = complete;

  trackingNext.style.background =
    complete ? "#64748b" : "#15803d";

  trackingNext.style.cursor =
    complete ? "default" : "pointer";

  trackingNext.textContent = complete
    ? "✓ Journey Completed"
    : "Mark as " + steps[completed];
}

// ======================================================
// 10. UPDATE TRACKING STATUS
// ======================================================

trackingNext.addEventListener("click", () => {

  const items = loadItems();

  const item = items.find(
    item => item.id === trackingSelect.value
  );

  if (!item) return;

  const history = trackingHistory(item);

  const steps = TRACKING_STEPS[item.category];

  if (!steps) return;

  const nextStatus = steps[history.length];

  if (!nextStatus) return;

  item.trackingHistory = [
    ...history,
    {
      status: nextStatus,
      time: new Date().toISOString()
    }
  ];

  try {

    saveItems(items);

    renderListings(item.id);

    trackingMessage.style.color = "#15803d";

    trackingMessage.textContent =
      "✓ Status successfully updated to: " + nextStatus;

  } catch {

    trackingMessage.style.color = "#dc2626";

    trackingMessage.textContent =
      "Unable to save the status. Please try again.";

  }

});

trackingSelect.addEventListener("change", () => {

  trackingMessage.textContent = "";

  showTracking();

});

trackingSearch.addEventListener("input", () => {

  trackingMessage.textContent = "";

  renderTracking();

});

// ======================================================
// 11. DISPLAY SUBMITTED ITEMS
// ======================================================

function makeListing(item) {

  const row = document.createElement("div");

  row.className = "item";

  row.style.flexWrap = "wrap";

  let photo;

  if (
    typeof item.photo === "string" &&
    /^data:image\/(jpeg|png|webp);base64,/.test(item.photo)
  ) {

    photo = document.createElement("img");

    photo.src = item.photo;

    photo.alt = "Photo of " + item.type;

    photo.className = "item-photo";

  } else {

    photo = document.createElement("div");

    photo.className = "item-photo photo-placeholder";

    photo.textContent = "📦";

    photo.setAttribute("aria-hidden", "true");
  }

  const copy = document.createElement("div");

  copy.className = "item-copy";

  const name = document.createElement("div");

  name.className = "item-name";

  name.textContent = item.type;

  const condition = document.createElement("div");

  condition.className = "item-condition";

  condition.textContent =
    CONDITION_LABELS[item.condition] || item.condition;

  const trackingLabel = document.createElement("div");

  trackingLabel.style.cssText = `
    font-size:11px;
    color:#64748b;
    margin-top:5px;
    overflow-wrap:anywhere;
  `;

  trackingLabel.textContent =
    "ID: " + trackingCode(item);

  const statusLabel = document.createElement("div");

  statusLabel.style.cssText = `
    font-size:12px;
    font-weight:bold;
    color:#15803d;
    margin-top:5px;
  `;

  statusLabel.textContent =
    "Status: " + currentStatus(item);

  copy.append(
    name,
    condition,
    trackingLabel,
    statusLabel
  );

  // Track item button

  const trackButton = document.createElement("button");

  trackButton.type = "button";

  trackButton.textContent = "Track";

  trackButton.style.cssText = `
    background:#15803d;
    color:white;
    border:none;
    border-radius:6px;
    padding:8px 12px;
    cursor:pointer;
    font-size:13px;
  `;

  trackButton.addEventListener("click", () => {

    trackingSearch.value = "";

    trackingMessage.textContent = "";

    renderTracking(item.id);

    trackingPanel.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  });

  // Remove item button

  const deleteButton = document.createElement("button");

  deleteButton.className = "delete-btn";

  deleteButton.type = "button";

  deleteButton.textContent = "Remove";

  deleteButton.setAttribute(
    "aria-label",
    "Remove " + item.type
  );

  deleteButton.addEventListener("click", () => {

    if (!confirm("Remove this item and its tracking history?")) {
      return;
    }

    try {

      saveItems(
        loadItems().filter(
          existing => existing.id !== item.id
        )
      );

      trackingMessage.textContent = "";

      renderListings();

      showMessage("Item removed.");

    } catch {

      showMessage(
        "Could not remove this item. Browser storage may be blocked.",
        true
      );

    }

  });

  row.append(
    photo,
    copy,
    trackButton,
    deleteButton
  );

  return row;
}

// ======================================================
// 12. REFRESH ALL LISTINGS
// ======================================================

function renderListings(preferredId) {

  const items = loadItems();

  document.getElementById("total-count").textContent =
    String(items.length);

  for (const category of CATEGORY_NAMES) {

    const categoryItems = items.filter(
      item => item.category === category
    );

    const target = document.getElementById(
      "list-" + category
    );

    target.replaceChildren();

    document.getElementById(
      "count-" + category
    ).textContent = String(categoryItems.length);

    if (categoryItems.length === 0) {

      const empty = document.createElement("p");

      empty.className = "empty";

      empty.textContent = "No items here yet.";

      target.append(empty);

    } else {

      for (const item of categoryItems) {

        target.append(makeListing(item));

      }

    }

  }

  document.getElementById("clearBtn").disabled =
    items.length === 0;

  renderTracking(preferredId);
}

// ======================================================
// 13. SUBMIT NEW E-WASTE ITEM
// ======================================================

document.getElementById("item-form")
  .addEventListener("submit", async event => {

    event.preventDefault();

    const button =
      document.getElementById("submitBtn");

    const type =
      document.getElementById("type").value;

    const condition =
      document.getElementById("condition").value;

    const file =
      document.getElementById("photo").files[0];

    const category = sortItem(type, condition);

    button.disabled = true;

    showMessage("Processing item…");

    try {

      const photo = await thumbnailFor(file);

      const now = new Date().toISOString();

      const item = {

        id: globalThis.crypto?.randomUUID?.() ||
          Date.now() + "-" + Math.random(),

        type,
        condition,
        category,
        photo,

        createdAt: now,

        trackingHistory: [
          {
            status: "Submitted",
            time: now
          },
          {
            status: "Segregated",
            time: now
          }
        ]

      };

      saveItems([item, ...loadItems()]);

      trackingSearch.value = "";

      trackingMessage.textContent = "";

      renderListings(item.id);

      document.getElementById("item-form").reset();

      showMessage(
        "✓ Sorted into: " + category +
        " | Tracking ID: " + trackingCode(item) +
        (type === "Battery"
          ? " (special battery recycling)"
          : "")
      );

    } catch (error) {

      const message =
        error?.name === "QuotaExceededError"
          ? "Browser storage is full. Remove some items or try a smaller photo."
          : (error.message || "Could not save the item.");

      showMessage(message, true);

    } finally {

      button.disabled = false;

    }

  });

// ======================================================
// 14. CLEAR ALL ITEMS
// ======================================================

document.getElementById("clearBtn")
  .addEventListener("click", () => {

    if (!confirm(
      "Remove all submitted items and tracking histories?"
    )) {
      return;
    }

    try {

      saveItems([]);

      trackingSearch.value = "";

      trackingMessage.textContent = "";

      renderListings();

      showMessage("All items cleared.");

    } catch {

      showMessage(
        "Could not clear the items. Browser storage may be blocked.",
        true
      );

    }

  });

// ======================================================
// 15. INITIALIZE APPLICATION
// ======================================================

renderListings();
