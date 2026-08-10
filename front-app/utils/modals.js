import { Modal } from 'bootstrap';
import GeoJSON from 'ol/format/GeoJSON.js';
import WKT from 'ol/format/WKT.js';
import { refreshParcelTooltip } from './identify.js'; // Import the new refresh function

export function openParcelRegistrationModal(feature, source, geoserverControl) {
  const modalElement = document.getElementById('parcel-registration-modal');
  const parcelModal = new Modal(modalElement);
  const form = document.getElementById('newParcelForm');

  const submitHandler = (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const landUse = formData.get('land_use');
    feature.set('land_use', landUse);

    // --- WFS-T Insert Logic ---
    const geometry = feature.getGeometry();
    // Ensure it's a polygon and get coordinates
    const coordinates = geometry.getType() === 'Polygon' ? geometry.getCoordinates()[0] : [];
    const posList = coordinates.map(coord => coord.join(' ')).join(' ');

    // Construct the WFS-T Insert XML payload
    const wfsInsertPayload = `
      <wfs:Transaction service="WFS" version="1.1.0"
        xmlns:wfs="http://www.opengis.net/wfs"
        xmlns:LAS="alid6.ir"
        xmlns:gml="http://www.opengis.net/gml">
        <wfs:Insert>
          <LAS:parcel>
            <LAS:geom>
              <gml:Polygon srsName="EPSG:3857">
                <gml:exterior>
                  <gml:LinearRing>
                    <gml:posList>${posList}</gml:posList>
                  </gml:LinearRing>
                </gml:exterior>
              </gml:Polygon>
            </LAS:geom>
            <LAS:land_use>${landUse || ''}</LAS:land_use>
          </LAS:parcel>
        </wfs:Insert>
      </wfs:Transaction>
    `;

    fetch('http://localhost:8080/geoserver/LAS/wfs', { // Use workspace-specific endpoint
      method: 'POST',
      headers: { 'Content-Type': 'application/xml' },
      body: wfsInsertPayload.trim(),
    }).then(response => response.text())
      .then(responseText => {
        // Check if the response indicates success (absence of <Exception> tag)
        if (!responseText.includes('Exception')) {
          alert('قطعه با موفقیت از طریق WFS-T ثبت شد.');
          geoserverControl?.refreshLayers();
          source.removeFeature(feature);
        } else {
          console.error('WFS-T Error:', responseText);
          alert('خطا در ثبت قطعه از طریق WFS-T.');
        }
      }).catch(err => {
        console.error('Error during WFS-T parcel registration:', err);
        alert('خطا در ارتباط با سرور.');
      });

    parcelModal.hide();
  };

  form.addEventListener('submit', submitHandler, { once: true });

  modalElement.addEventListener('hidden.bs.modal', () => {
    form.removeEventListener('submit', submitHandler);
    if (!feature.get('land_use')) { 
        source.removeFeature(feature);
    }
    form.reset();
  }, { once: true });

  parcelModal.show();
}

export function openLandUseChangeModal(parcelId, map) { // Added map parameter
  const modalElement = document.getElementById('landuse-change-modal');
  const landUseModal = new Modal(modalElement);
  const form = document.getElementById('landuseChangeForm');
  document.getElementById('parcel-id-for-change').value = parcelId;

  const submitHandler = (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const parcelIdValue = formData.get('parcel_id'); // Get parcel_id from hidden input
    const payload = {
      "parcel_id": parseInt(parcelIdValue, 10), // Ensure it's an integer
      "new_land_use": formData.get('new_land_use') // New land use from select
    };

    fetch(`http://localhost:8000/api/parcels/${parcelId}/request-land-use-change/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(response => {
        alert(response.ok ? 'درخواست تغییر کاربری با موفقیت ثبت شد.' : 'خطا در ثبت درخواست تغییر کاربری.');
        if (response.ok) {
          refreshParcelTooltip(map); // Refresh tooltip on success
        }
        landUseModal.hide(); // Hide modal after API response
      })
      .catch(err => {
        console.error('Error during land use change request:', err);
        alert('خطا در ارتباط با سرور.');
        landUseModal.hide(); // Hide modal even on error
      });
  };
  
  form.addEventListener('submit', submitHandler, { once: true });
  landUseModal.show();
}

/**
 * Handles the decision (approval or rejection) for a land use change request.
 * @param {string} parcelId The ID of the parcel.
 * @param {import("ol/Map.js").default} map The map instance for refreshing the tooltip.
 * @param {boolean} isApproved True to approve, false to reject.
 * @param {import("../layerControl.js").GeoserverLayerControl | undefined} geoserverControl
 */
export function handleLandUseChangeDecision(parcelId, map, isApproved, geoserverControl) {
  const payload = {
    approve: isApproved,
  };

  fetch(`http://localhost:8000/api/parcels/${parcelId}/approve-land-use-change/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  .then(response => {
    const actionText = isApproved ? 'تایید' : 'رد';
    alert(response.ok ? `درخواست با موفقیت ${actionText} شد.` : `خطا در ${actionText} درخواست.`);
    if (response.ok) {
      geoserverControl?.refreshLayers();
      refreshParcelTooltip(map); // Refresh tooltip on success
    }
  })
  .catch(err => { console.error('Error during land use change decision:', err); alert('خطا در ارتباط با سرور.'); });
}