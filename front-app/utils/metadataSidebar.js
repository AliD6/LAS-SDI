let metadataSidebarElement;
let mapContainerElement;
let searchForm;
let searchInput;
let resultsContainer;
let detailsContainer;

const GEONETWORK_URL = 'http://localhost:8081/geonetwork';

export function initializeMetadataSidebar() {
    metadataSidebarElement = document.getElementById('metadata-sidebar');
    mapContainerElement = document.getElementById('map-container');
    searchForm = document.getElementById('metadata-search-form');
    searchInput = document.getElementById('metadata-search-input');
    resultsContainer = document.getElementById('metadata-results-container');
    detailsContainer = document.getElementById('metadata-details-container');

    if (!metadataSidebarElement || !mapContainerElement || !searchForm || !searchInput || !resultsContainer || !detailsContainer) {
        console.error('One or more metadata sidebar elements were not found in the DOM.');
        return;
    }

    searchForm.addEventListener('submit', handleSearch);
    // Listen for the 'search' event, which fires when the user clears the input with the 'x'
    searchInput.addEventListener('search', handleInputClear);
}

function handleInputClear(event) {
    // If the input is empty, it means the user cleared it.
    if (event.target.value === '') {
        detailsContainer.innerHTML = ''; // Clear the details
        fetchAndDisplayDefaultRecords(); // Fetch and display the default list
    }
}

async function handleSearch(event) {
    event.preventDefault();
    const query = searchInput.value.trim();
    if (!query) {
        await fetchAndDisplayDefaultRecords();
        return;
    }

    // Using GeoNetwork's q API for simple search
    const url = `${GEONETWORK_URL}/srv/api/q?any=${encodeURIComponent(query)}&fast=index&_content_type=json`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`GeoNetwork search failed: ${response.statusText}`);
        const data = await response.json();
        displaySearchResults(data.metadata);
    } catch (error) {
        console.error('Error searching metadata:', error);
        resultsContainer.innerHTML = '<p class="text-danger">خطا در جستجوی فراداده.</p>';
    }
}

async function fetchAndDisplayDefaultRecords() {
    // Perform a general search for all records instead of using hardcoded UUIDs
    const url = `${GEONETWORK_URL}/srv/api/q?fast=index&_content_type=json`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`GeoNetwork default search failed: ${response.statusText}`);
        const data = await response.json();
        // The API returns metadata records in an array called 'metadata'
        displaySearchResults(data.metadata);
    } catch (error) {
        console.error('Error fetching default metadata records:', error);
        resultsContainer.innerHTML = '<p class="text-danger">خطا در بارگذاری لیست فراداده.</p>';
    }
}

function displaySearchResults(records) {
    resultsContainer.innerHTML = '';
    detailsContainer.innerHTML = ''; // Clear previous details view

    // Ensure records is always an array. If it's a single object, wrap it in an array.
    const recordsArray = Array.isArray(records) ? records : (records ? [records] : []);

    if (recordsArray.length === 0) {
        resultsContainer.innerHTML = '<p>هیچ رکوردی یافت نشد.</p>';
        return;
    }

    const list = document.createElement('ul');
    list.className = 'list-group';
    recordsArray.forEach(record => {
        const title = record.title?.['#text'] || record.defaultTitle || 'عنوان نامشخص';
        const uuid = record['geonet:info']?.uuid; // Correct path to UUID inside 'geonet:info'
        const listItem = document.createElement('li');
        listItem.className = 'list-group-item list-group-item-action';
        listItem.style.cursor = 'pointer';
        listItem.innerText = title;
        listItem.addEventListener('click', () => showRecordDetails(uuid));
        list.appendChild(listItem);
    });
    resultsContainer.appendChild(list);
}

async function showRecordDetails(uuid) {
    const url = `${GEONETWORK_URL}/srv/api/records/${uuid}/formatters/json?profile=full`;
    try {
        const response = await fetch(url);
        if (!response.ok) { // Check if the HTTP status is not 2xx
            const errorText = await response.text(); // Read error message from server
            console.error(`Server responded with status ${response.status}: ${errorText}`);
            throw new Error(`Failed to fetch record details: ${response.statusText}. Server response: ${errorText}`);
        }
        
        // The response is XML, so we need to parse it as text first.
        const xmlText = await response.text();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "application/xml");
        
        // Check for XML parsing errors
        if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
            console.error('XML parsing error:', xmlDoc.getElementsByTagName('parsererror')[0].textContent);
            throw new Error('Failed to parse XML response from GeoNetwork.');
        }

        // Helper function to get text content from XML, handling namespaces
        const getText = (xpath) => {
            // Define a custom namespace resolver for gmd, gco, and gml prefixes
            const nsResolver = (prefix) => {
                const ns = {
                    'gmd': 'http://www.isotc211.org/2005/gmd',
                    'gco': 'http://www.isotc211.org/2005/gco',
                    'gml': 'http://www.opengis.net/gml/3.2'
                };
                return ns[prefix] || null;
            };
            const result = xmlDoc.evaluate(xpath, xmlDoc, nsResolver, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
            return result.singleNodeValue ? result.singleNodeValue.textContent : null;
        };

        // Extract data from the XML document
        const title = getText('//gmd:MD_DataIdentification/gmd:citation/gmd:CI_Citation/gmd:title/gco:CharacterString') || 'جزئیات رکورد';
        const abstract = getText('//gmd:MD_DataIdentification/gmd:abstract/gco:CharacterString') || 'چکیده‌ای وجود ندارد.';
        const metadataCreationDate = getText('//gmd:dateStamp/gco:Date') || 'نامشخص';
        const datasetCreationDate = getText('//gmd:MD_DataIdentification/gmd:citation/gmd:CI_Citation/gmd:date/gmd:CI_Date/gmd:date/gco:Date') || 'نامشخص';
        const responsiblePartyName = getText('//gmd:contact/gmd:CI_ResponsibleParty/gmd:individualName/gco:CharacterString') || 'نامشخص';
        const responsiblePartyRole = getText('//gmd:contact/gmd:CI_ResponsibleParty/gmd:role/gmd:CI_RoleCode/@codeListValue') || 'نامشخص';
        const metadataStandardName = getText('//gmd:metadataStandardName/gco:CharacterString') || 'نامشخص';
        const metadataStandardVersion = getText('//gmd:metadataStandardVersion/gco:CharacterString') || 'نامشخص';
        const topicCategory = getText('//gmd:MD_DataIdentification/gmd:topicCategory/gmd:MD_TopicCategoryCode') || 'نامشخص';
        const lineage = getText('//gmd:DQ_DataQuality/gmd:lineage/gmd:LI_Lineage/gmd:statement/gco:CharacterString') || 'نامشخص';

        // Geographic Bounding Box
        const westBoundLongitude = getText('//gmd:EX_GeographicBoundingBox/gmd:westBoundLongitude/gco:Decimal');
        const eastBoundLongitude = getText('//gmd:EX_GeographicBoundingBox/gmd:eastBoundLongitude/gco:Decimal');
        const southBoundLatitude = getText('//gmd:EX_GeographicBoundingBox/gmd:southBoundLatitude/gco:Decimal');
        const northBoundLatitude = getText('//gmd:EX_GeographicBoundingBox/gmd:northBoundLatitude/gco:Decimal');
        const bbox = (westBoundLongitude && eastBoundLongitude && southBoundLatitude && northBoundLatitude) ?
                     `W: ${westBoundLongitude}, E: ${eastBoundLongitude}, S: ${southBoundLatitude}, N: ${northBoundLatitude}` : 'نامشخص';

        detailsContainer.innerHTML = `
            <h5>${title}</h5>
            <p><small class="text-muted">UUID: ${uuid}</small></p>
            <p>${abstract}</p>
            <hr dir="rtl">
            <p><strong>تاریخ ایجاد فراداده:</strong> ${metadataCreationDate}</p>
            <p><strong>تاریخ ایجاد مجموعه داده:</strong> ${datasetCreationDate}</p>
            <p><strong>مسئول:</strong> ${responsiblePartyName} (${responsiblePartyRole})</p>
            <p><strong>استاندارد فراداده:</strong> ${metadataStandardName} (نسخه ${metadataStandardVersion})</p>
            <p><strong>دسته بندی موضوعی:</strong> ${topicCategory}</p>
            <p><strong>محدوده جغرافیایی:</strong> ${bbox}</p>
            <p><strong>سابقه و تبار:</strong> ${lineage}</p>
        `;
    } catch (error) {
        console.error('Error showing record details:', error);
        detailsContainer.innerHTML = '<p class="text-danger">خطا در نمایش جزئیات.</p>';
    }
}

export function toggleMetadataSidebar(show) {
    if (!metadataSidebarElement) initializeMetadataSidebar();

    if (show) {
        mapContainerElement.style.marginRight = `${metadataSidebarElement.offsetWidth}px`;
        metadataSidebarElement.classList.add('visible');
        fetchAndDisplayDefaultRecords(); // Load default records when sidebar opens
    } else {
        mapContainerElement.style.marginRight = '0';
        metadataSidebarElement.classList.remove('visible');
    }
    window.olMap.updateSize();
}