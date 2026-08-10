import { refreshParcelTooltip } from "./identify.js";

const persianLabels = {
    id: 'شناسه',
    land_use: 'کاربری',
    requested_land_use: 'کاربری درخواستی',
    zone: 'منطقه ارزیابی',
    name: 'نام',
    value: 'ارزش',
    rights: 'حقوق',
    right_type: 'نوع حق',
    registration_date: 'تاریخ ثبت',
    is_active: 'فعال',
    expire_date: 'تاریخ انقضا',
    user: 'کاربر',
    username: 'نام کاربری',
    first_name: 'نام',
    last_name: 'نام خانوادگی',
    national_code: 'کد ملی',
    administrative_sources: 'منابع اداری',
    type: 'نوع',
    status: 'وضعیت',
    document_ref: 'مرجع سند',
    geom: 'هندسه'
};

let mainSidebarElement;
let sidebarParcelDetailsElement;
let toggleButton;
let parcelDetailsContent;
let parcelDetailsMinimized;
let transferOwnershipCard;
let transferOwnershipForm;
let approveTransferCard;
let formalizeCheckbox;
let transferParcelIdHiddenInput;
let isMinimized = false;

/**
 * Converts a JSON object into an HTML table with Persian labels.
 * @param {object} data The JSON data to convert.
 * @param {string[]} excludeKeys Keys to exclude from the table.
 * @param {number} level Current nesting level for indentation.
 * @returns {string} HTML string of the table.
 */
function buildDetailsTable(data, excludeKeys = [], level = 0) {
    let html = `<table class="table table-sm table-bordered" style="margin-bottom: 0; font-size: 0.9em;" dir="rtl">`;
    for (const key in data) {
        if (data.hasOwnProperty(key) && !excludeKeys.includes(key)) {
            const value = data[key];
            const label = persianLabels[key] || key;

            html += `<tr><td style="width: 30%; text-align: right; padding-left: ${level * 10}px;"><b>${label}:</b></td><td style="text-align: left;">`;
            
            if (key === 'rights' && Array.isArray(value)) {
                if (value.length > 0) {
                    const accordionId = `accordion-rights-${level}`;
                    html += `<div class="accordion accordion-flush" id="${accordionId}">`;
                    value.forEach((right, index) => {
                        const rightId = right.id || `right-${index}`;
                        const collapseId = `collapse-right-${rightId}`;
                        html += `
                            <div class="accordion-item">
                                <h2 class="accordion-header" id="heading-${collapseId}">
                                    <button class="accordion-button accordion-button-custom collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#${collapseId}" aria-expanded="false" aria-controls="${collapseId}">
                                        <span class="d-flex justify-content-between w-100">
                                            <span>شناسه حق: ${rightId}</span>
                                            <span><span class="maximize-icon" style="display: none;">➖</span><span class="minimize-icon">➕</span></span>
                                        </span>
                                    </button>
                                </h2>
                                <div id="${collapseId}" class="accordion-collapse collapse" aria-labelledby="heading-${collapseId}">
                                    <div class="accordion-body p-0">${buildDetailsTable(right, ['id'], level + 1)}</div>
                                </div>
                            </div>`;
                    });
                    html += '</div>';
                } else {
                    html += 'ندارد';
                }
            } else if (typeof value === 'object' && value !== null) {
                if (Array.isArray(value)) {
                    if (value.length > 0) {
                        html += `<ul>`;
                        value.forEach(item => {
                            html += `<li>${buildDetailsTable(item, [], level + 1)}</li>`;
                        });
                        html += `</ul>`;
                    } else {
                        html += `ندارد`;
                    }
                } else {
                    html += buildDetailsTable(value, [], level + 1);
                }
            } else {
                html += value !== null ? value : 'نامشخص';
            }
            html += `</td></tr>`;
        }
    }
    html += `</table>`;
    return html;
}

export function initializeSidebarParcelDetails() {
    mainSidebarElement = document.getElementById('sidebar');
    sidebarParcelDetailsElement = document.getElementById('sidebar-parcel-details');
    toggleButton = document.getElementById('toggle-parcel-details-btn');
    parcelDetailsContent = document.getElementById('parcel-details-content');
    parcelDetailsMinimized = document.getElementById('parcel-details-minimized');
    transferOwnershipCard = document.getElementById('transfer-ownership-card');
    transferOwnershipForm = document.getElementById('transferOwnershipForm');
    approveTransferCard = document.getElementById('approve-transfer-card');
    formalizeCheckbox = document.getElementById('formalize-checkbox');
    transferParcelIdHiddenInput = document.getElementById('transferParcelIdHidden');

    if (toggleButton) {
        toggleButton.addEventListener('click', toggleSidebarParcelDetails);
    }

    if (transferOwnershipForm) {
        transferOwnershipForm.addEventListener('submit', handleTransferOwnership);
    }

    if (formalizeCheckbox) {
        formalizeCheckbox.addEventListener('change', (event) => {
            const nationalCodeInput = document.getElementById('transferNewUserNationalCode');
            if (event.target.checked) {
                const currentOwnerNationalCode = event.target.dataset.currentOwnerNationalCode;
                nationalCodeInput.value = currentOwnerNationalCode || '';
                nationalCodeInput.disabled = true;
            } else {
                nationalCodeInput.value = '';
                nationalCodeInput.disabled = false;
            }
        });
    }
}

export function showSidebarParcelDetails(parcelDetail, map) {
    if (!sidebarParcelDetailsElement) initializeSidebarParcelDetails(); // Ensure elements are initialized

    if (parcelDetail) {
        // Update minimized view
        document.getElementById('sidebar-parcel-id-minimized').innerText = parcelDetail.id;

        // Update full view
        document.getElementById('sidebar-parcel-id-full').innerText = parcelDetail.id;
        document.getElementById('sidebar-parcel-landuse-full').innerText = parcelDetail.land_use || 'نامشخص';
        if (parcelDetail.requested_land_use){
            document.getElementById('sidebar-parcel-requested-landuse-full').parentElement.style.display = "block";
            document.getElementById('sidebar-parcel-requested-landuse-full').innerText = parcelDetail.requested_land_use;
        }else{
            document.getElementById('sidebar-parcel-requested-landuse-full').parentElement.style.display = "none";
        }

        const excludeFromOtherDetails = ['id', 'land_use', 'requested_land_use', 'geom'];
        const otherDetailsContainer = document.getElementById('sidebar-parcel-other-details');
        if (otherDetailsContainer) {
            otherDetailsContainer.innerHTML = buildDetailsTable(parcelDetail, excludeFromOtherDetails);
        }

        // Add event listeners for custom accordion buttons after they are in the DOM
        const rightsAccordions = otherDetailsContainer.querySelectorAll('.accordion.accordion-flush');
        rightsAccordions.forEach(accordion => {
            const collapseElements = accordion.querySelectorAll('.accordion-collapse');
            collapseElements.forEach(collapseElement => {
                const button = accordion.querySelector(`[data-bs-target="#${collapseElement.id}"]`);

                collapseElement.addEventListener('show.bs.collapse', () => {
                    // Manually close other open items in the same accordion
                    collapseElements.forEach(otherEl => {
                        if (otherEl !== collapseElement) {
                            const bsCollapse = bootstrap.Collapse.getInstance(otherEl);
                            if (bsCollapse) bsCollapse.hide();
                        }
                    });
                    // Update icon for the opening item
                    if (button) {
                        button.querySelector('.maximize-icon').style.display = 'inline';
                        button.querySelector('.minimize-icon').style.display = 'none';
                    }
                });
                collapseElement.addEventListener('hide.bs.collapse', () => {
                    if (button) {
                        button.querySelector('.maximize-icon').style.display = 'none';
                        button.querySelector('.minimize-icon').style.display = 'inline';
                    }
                });
            });
        });

        // Inject custom styles to override Bootstrap defaults for our accordion
        const styleId = 'custom-accordion-styles';
        if (!document.getElementById(styleId)) {
            document.head.insertAdjacentHTML('beforeend', `<style id="${styleId}">.accordion-button-custom:not(.collapsed){background-color:transparent;box-shadow:none;color:inherit;}.accordion-button-custom::after{display:none;}</style>`);
        }

        showMainSidebar();
        sidebarParcelDetailsElement.style.display = 'block';

        // Find the active right to get current owner info for formalization, regardless of other conditions
        const activeRight = parcelDetail.rights?.find(r => r.right_type === 1 && r.is_active === true);
        const currentOwner = activeRight?.user;
        if (formalizeCheckbox && currentOwner) {
            formalizeCheckbox.dataset.currentOwnerNationalCode = currentOwner.national_code;
        }

        // Logic to show either "Approve Transfer" or "Transfer Ownership"
        const pendingRight = parcelDetail.rights?.find(r => 
            r.right_type === 1 && 
            r.is_active === false &&
            r.administrative_sources?.some(s => s.status === 'در انتظار بررسی')
        );

        if (pendingRight) {
            const newOwner = pendingRight.user;

            document.getElementById('current-owner-name').innerText = currentOwner ? `${currentOwner.first_name} ${currentOwner.last_name}` : 'نامشخص';
            document.getElementById('new-owner-name').innerText = newOwner ? `${newOwner.first_name} ${newOwner.last_name}` : 'نامشخص';
            
            const approveBtn = document.getElementById('approve-transfer-btn');
            const rejectBtn = document.getElementById('reject-transfer-btn');

            // Use .cloneNode to remove old event listeners
            const newApproveBtn = approveBtn.cloneNode(true);
            approveBtn.parentNode.replaceChild(newApproveBtn, approveBtn);
            newApproveBtn.addEventListener('click', () => handleApproveTransfer(parcelDetail.id, true));

            const newRejectBtn = rejectBtn.cloneNode(true);
            rejectBtn.parentNode.replaceChild(newRejectBtn, rejectBtn);
            newRejectBtn.addEventListener('click', () => handleApproveTransfer(parcelDetail.id, false));

            hideTransferOwnershipForm();
            showApproveTransferForm();
        } else {
            hideApproveTransferForm();
            showTransferOwnershipForm(parcelDetail.id, map);
        }

        // Reset to maximized state when new data is shown
        isMinimized = false;
        parcelDetailsContent.style.display = 'block';
        parcelDetailsMinimized.style.display = 'none';
        toggleButton.querySelector('.maximize-icon').style.display = 'inline';
        toggleButton.querySelector('.minimize-icon').style.display = 'none';
    } else {
        hideSidebarParcelDetails();
    }
}

export function hideSidebarParcelDetails() {
    if (sidebarParcelDetailsElement) {
        sidebarParcelDetailsElement.style.display = 'none';
        hideMainSidebar();
        hideApproveTransferForm();
        hideTransferOwnershipForm();
    }
}

function showTransferOwnershipForm(parcelId, map) {
    if (transferOwnershipCard && transferParcelIdHiddenInput) {
        transferParcelIdHiddenInput.value = parcelId;
        transferOwnershipCard.style.display = 'block';
    }
}

function hideTransferOwnershipForm() {
    if (transferOwnershipCard && transferOwnershipForm) {
        transferOwnershipCard.style.display = 'none';
        // Reset formalize checkbox and input
        if (formalizeCheckbox) {
            formalizeCheckbox.checked = false;
            document.getElementById('transferNewUserNationalCode').disabled = false;
        }
        transferOwnershipForm.reset();
    }
}

function showApproveTransferForm() {
    if (approveTransferCard) {
        approveTransferCard.style.display = 'block';
    }
}

function hideApproveTransferForm() {
    if (approveTransferCard) {
        approveTransferCard.style.display = 'none';
    }
}

function toggleSidebarParcelDetails() {
    isMinimized = !isMinimized;
    parcelDetailsContent.style.display = isMinimized ? 'none' : 'block';
    parcelDetailsMinimized.style.display = isMinimized ? 'block' : 'none';
    toggleButton.querySelector('.maximize-icon').style.display = isMinimized ? 'none' : 'inline';
    toggleButton.querySelector('.minimize-icon').style.display = isMinimized ? 'inline' : 'none';
}

function showMainSidebar() {
    if (mainSidebarElement) {
        mainSidebarElement.classList.add('visible');
    }
}

function hideMainSidebar() {
    if (mainSidebarElement) {
        mainSidebarElement.classList.remove('visible');
    }
}

function handleTransferOwnership(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    const parcelId = formData.get('parcel_id');
    
    // Read the national code directly from the input element's value,
    // because disabled fields are not included in FormData.
    const nationalCodeInput = document.getElementById('transferNewUserNationalCode');
    const data = {
        new_user_national_code: nationalCodeInput.value,
        document_ref: formData.get('document_ref')
    };

    fetch(`http://localhost:8000/api/parcels/${parcelId}/transfer-ownership/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    })
    .then(response => response.json().then(body => ({ ok: response.ok, body })))
    .then(({ ok, body }) => {
        alert(ok ? 'درخواست انتقال مالکیت یا رسمی سازی با موفقیت انجام شد.' : `خطا: ${body.detail || 'مشکلی پیش آمد.'}`);
        if (ok) {
            const map = window.olMap; // Access the global map instance
            if (map) refreshParcelTooltip(map);
        }
    })
    .catch(error => console.error('Error transferring ownership:', error));
}

function handleApproveTransfer(parcelId, isApproved) {
    const payload = { approve: isApproved };

    fetch(`http://localhost:8000/api/parcels/${parcelId}/approve-transfer/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(response => response.json().then(body => ({ ok: response.ok, body })))
    .then(({ ok, body }) => {
        const actionText = isApproved ? 'تایید' : 'رد';
        alert(ok ? `انتقال مالکیت یا رسمی سازی با موفقیت ${actionText} شد.` : `خطا: ${body.detail || 'مشکلی پیش آمد.'}`);
        if (ok) {
            const map = window.olMap;
            if (map) refreshParcelTooltip(map);
        }
    })
    .catch(error => console.error('Error in approve/reject transfer:', error));
}