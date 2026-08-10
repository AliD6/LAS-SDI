import Overlay from 'ol/Overlay.js';
import LayerGroup from 'ol/layer/Group.js';
import { TileWMS } from 'ol/source.js';
import Polygon from 'ol/geom/Polygon.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import { showSidebarParcelDetails, hideSidebarParcelDetails } from './sidebar.js';
import { openLandUseChangeModal, handleLandUseChangeDecision } from './modals.js';

// Global variables within the module scope to manage tooltip and last click event
let tooltipElement;
let tooltipOverlay;
let lastClickEvt = null; // Stores the last click event for refreshing
let identifyControlInstance = null; // Stores the identify control instance

/**
 * Updates the content of the identify tooltip and attaches event listeners.
 * @param {import("ol/Map.js").default} map
 * @param {import("ol/coordinate.js").Coordinate} coordinate
 * @param {string|null} identifiedParcelId
 * @param {string|null} identifiedParcelRequestedLandUse
 * @param {string[]} featureContents - Array of HTML strings for each identified feature
 * @param {object|null} fullParcelDetail - The full parcel detail object from the API
 * @param {import("../layerControl.js").GeoserverLayerControl | undefined} geoserverControl
 */
function updateTooltipDisplay(map, coordinate, identifiedParcelId, identifiedParcelLandUse, identifiedParcelRequestedLandUse, fullParcelDetail, geoserverControl) {
  let content = `<div style="text-align: right; margin-bottom: 5px;"><span class="close-tooltip" style="cursor: pointer; font-size: 14px; font-weight: bold; color: #ff4d4d;">✖</span></div>`;
  
  if (identifiedParcelId) {
    content += `<b>شناسه:</b> ${identifiedParcelId}<br/>`;
    content += `<b>کاربری:</b> ${identifiedParcelLandUse || 'نامشخص'}<br/>`;
    content += `<b>کاربری درخواستی:</b> ${identifiedParcelRequestedLandUse || 'نامشخص'}<br/>`;
    
    if (identifiedParcelId) {
      if (identifiedParcelRequestedLandUse) { // If requested_land_use has a value
        content += `<div style="margin-top: 10px; text-align: center; display: flex; gap: 5px; justify-content: center;">
                      <button id="approve-landuse-btn" class="btn btn-sm btn-success" data-parcel-id="${identifiedParcelId}">تایید درخواست</button>
                      <button id="reject-landuse-btn" class="btn btn-sm btn-danger" data-parcel-id="${identifiedParcelId}">رد درخواست</button>
                    </div>`;
      } else { // If requested_land_use is null or empty
        content += `<div style="margin-top: 10px; text-align: center;">
                      <button id="request-landuse-btn" class="btn btn-sm btn-warning" data-parcel-id="${identifiedParcelId}">درخواست تغییر کاربری</button>
                    </div>`;
      }
    }
  } else {
    content += 'عارضه ای پیدا نشد';
  }

  // Manage sidebar visibility and content
  if (fullParcelDetail) {
    showSidebarParcelDetails(fullParcelDetail, map);
  } else {
    hideSidebarParcelDetails();
  }

  tooltipElement.innerHTML = content;
  tooltipOverlay.setPosition(coordinate);
  tooltipElement.style.display = 'block';

  tooltipElement.querySelector('.close-tooltip')?.addEventListener('click', () => {
    tooltipElement.style.display = 'none';
    hideSidebarParcelDetails(); // Hide sidebar when tooltip is closed
  });

  tooltipElement.querySelector('#request-landuse-btn')?.addEventListener('click', (e) => {
    openLandUseChangeModal(e.target.dataset.parcelId, map); // Pass map for refresh
  });

  tooltipElement.querySelector('#approve-landuse-btn')?.addEventListener('click', (e) => {
    handleLandUseChangeDecision(e.target.dataset.parcelId, map, true, geoserverControl); // Approve
  });

  tooltipElement.querySelector('#reject-landuse-btn')?.addEventListener('click', (e) => {
    handleLandUseChangeDecision(e.target.dataset.parcelId, map, false, geoserverControl); // Reject 
  });
}

/**
 * Performs the WFS identify query and displays the tooltip.
 * @param {import("ol/Map.js").default} map
 * @param {import("ol/MapBrowserEvent.js").default} evt
 * @param {import("../layerControl.js").GeoserverLayerControl | undefined} geoserverControl
 */
async function performIdentifyAndDisplayTooltip(map, evt, geoserverControl) {
  if (!identifyControlInstance.active) { // Use the stored instance
    tooltipElement.style.display = 'none';
    return;
  }

  lastClickEvt = evt; // Store the current click event

  let identifiedParcelId = null;
  let requestedLandUse = null;
  let landUse = null; // To store the current land_use
  let fullParcelDetail = null; // To store the entire API response for the sidebar

  // 1. Create a small polygon around the click point
  const buffer = map.getView().getResolution() * 5;
  const clickPolygon = new Polygon([[
    [evt.coordinate[0] - buffer, evt.coordinate[1] - buffer],
    [evt.coordinate[0] + buffer, evt.coordinate[1] - buffer],
    [evt.coordinate[0] + buffer, evt.coordinate[1] + buffer],
    [evt.coordinate[0] - buffer, evt.coordinate[1] + buffer],
    [evt.coordinate[0] - buffer, evt.coordinate[1] - buffer]
  ]]);

  // 2. Convert the geometry to a GeoJSON string
  const geojsonFormat = new GeoJSON();
  const geojsonGeom = JSON.parse(geojsonFormat.writeGeometry(clickPolygon));
  
  // 3. Call the new API
  try {
    const response = await fetch('http://localhost:8000/api/parcels/find-by-geometry/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geom: JSON.stringify(geojsonGeom) }),
    });

    if (response.ok) { 
      const parcelDetail = await response.json();
      fullParcelDetail = parcelDetail; // Store full detail for sidebar
      identifiedParcelId = parcelDetail.id;
      landUse = parcelDetail.land_use;
      requestedLandUse = parcelDetail.requested_land_use;
      
    } else if (response.status === 404) {
      // No feature found, but we still want to show the tooltip with a message.
      // The sidebar will be handled in updateTooltipDisplay.
    } else {
      // Handle other errors like 400 or 500
      const errorData = await response.text();
      console.error('API Error:', errorData);
      featureContents.push(`خطا در دریافت اطلاعات: ${response.statusText}`);
    }
  } catch (error) {
    console.error('Fetch Error:', error);
    featureContents.push('خطا در ارتباط با سرور.');
  }

  // 4. Update the tooltip display with the results
  updateTooltipDisplay(map, evt.coordinate, identifiedParcelId, landUse, requestedLandUse, fullParcelDetail, geoserverControl);
}

export function initializeIdentify(map, identifyControl, geoserverControl) {
  identifyControlInstance = identifyControl; // Store the instance

  tooltipElement = document.createElement('div'); // Assign to module-scoped variable
  tooltipElement.className = 'map-tooltip';
  tooltipElement.style.position = 'absolute';
  tooltipElement.style.background = 'rgba(0, 0, 0, 0.85)';
  tooltipElement.style.color = 'white';
  tooltipElement.style.padding = '10px 15px';
  tooltipElement.style.borderRadius = '6px';
  tooltipElement.style.whiteSpace = 'nowrap';
  tooltipElement.style.pointerEvents = 'auto';
  tooltipElement.style.zIndex = '10000';
  tooltipElement.style.display = 'none';
  tooltipElement.style.textAlign = 'right'; // Added for right-to-left text alignment

  tooltipOverlay = new Overlay({ // Assign to module-scoped variable
    element: tooltipElement,
    offset: [0, 0],
    positioning: 'top-left'
  });
  map.addOverlay(tooltipOverlay);

  map.on('singleclick', (evt) => {
    if (!identifyControlInstance.active) { // Use the stored instance
      tooltipElement.style.display = 'none';
      hideSidebarParcelDetails(); // Hide sidebar if identify is not active
      return;
    }
    performIdentifyAndDisplayTooltip(map, evt, geoserverControl);
  });

  identifyControl.on('change:active', (evt) => {
    // When identify control is toggled off
    if (!evt.active) {
      tooltipElement.style.display = 'none';
      lastClickEvt = null; // Clear last click event when identify is deactivated
      hideSidebarParcelDetails(); // Hide sidebar when identify is deactivated
    }
  });
}

/**
 * Refreshes the identify tooltip for the last clicked parcel.
 * This function is intended to be called after a successful modal operation.
 * @param {import("ol/Map.js").default} map
 */
export function refreshParcelTooltip(map) {
  if (identifyControlInstance.active && lastClickEvt) {
    performIdentifyAndDisplayTooltip(map, lastClickEvt, window.geoserverControlInstance);
  } else if (!identifyControlInstance.active) {
    hideSidebarParcelDetails(); // Ensure sidebar is hidden if identify is off
  } else {
    // If identify control is not active or no previous click, hide tooltip
    tooltipElement.style.display = 'none';
  }
}