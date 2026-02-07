document.addEventListener('DOMContentLoaded', () => {
    // Auth Check
    const path = window.location.pathname;
    if (path.includes('dashboard') || path.includes('fir')) {
        if (!localStorage.getItem('isLoggedIn')) {
            window.location.href = 'index.html';
        }
    }

    // Init Data
    if (!localStorage.getItem('firRecords')) {
        fetch('js/data.json')
            .then(res => res.json())
            .then(data => {
                localStorage.setItem('firRecords', JSON.stringify(data));
                location.reload();
            });
    }

    if (document.getElementById('dashboard-stats')) renderDashboard();
    if (document.getElementById('fir-modules')) renderFIRModules();
});

function login(e) {
    e.preventDefault();
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;
    if (u === 'admin' && p === 'admin123') {
        localStorage.setItem('isLoggedIn', 'true');
        window.location.href = 'dashboard.html';
    } else {
        alert('Invalid Credentials');
    }
}

function renderDashboard() {
    const records = Storage.getRecords();
    document.getElementById('total-firs').innerText = records.length;
    // Check JER_STATUS == "1" means Received, so != "1" is Pending
    document.getElementById('pending-jer').innerText = records.filter(r => r.JER_STATUS !== "1").length;
    document.getElementById('paid-cases').innerText = records.filter(r => r.status.includes('Paid')).length;

    const ctx = document.getElementById('districtChart');
    if (ctx) {
        const counts = {};
        records.forEach(r => counts[r.DISTRICT_NAME] = (counts[r.DISTRICT_NAME] || 0) + 1);
        new Chart(ctx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: Object.keys(counts),
                datasets: [{ label: 'FIRs', data: Object.values(counts), backgroundColor: '#6B1F07' }]
            }
        });
    }

    // Recent Report Logic
    const reportTable = document.getElementById('recent-report');
    if (reportTable) {
        reportTable.innerHTML = '';
        const recent = records.slice().reverse().slice(0, 10);
        recent.forEach(r => {
            let badgeClass = 'bg-secondary';
            if(r.status.includes('Paid')) badgeClass = 'bg-success';
            else if(r.status.includes('Processing')) badgeClass = 'bg-warning text-dark';
            else if(r.status.includes('Sanctioned')) badgeClass = 'bg-info text-dark';

            reportTable.innerHTML += `<tr>
                <td>${r.FIR_NO}</td>
                <td>${r.VICTIM_PERSON_NAME}</td>
                <td><span class="badge ${badgeClass}">${r.status}</span></td>
            </tr>`;
        });
    }
}

function renderFIRModules() {
    const records = Storage.getRecords();
    const t1 = document.getElementById('table-records');
    const t2 = document.getElementById('table-sanctioned');
    const t3 = document.getElementById('table-processing');
    const t4 = document.getElementById('table-transactions');

    if(t1) t1.innerHTML = '';
    if(t2) t2.innerHTML = '';
    if(t3) t3.innerHTML = '';
    if(t4) t4.innerHTML = '';

    records.forEach(r => {
        // Module 1: FIR Records
        if(t1) {
            t1.innerHTML += `<tr>
                <td>${r.FIR_NO}</td>
                <td>${r.REG_DT}</td>
                <td>${r.DISTRICT_NAME}</td>
                <td>${r.VICTIM_PERSON_NAME}</td>
                <td>${r.status}</td>
            </tr>`;
        }

        // Module 2: Sanctioned Details
        if(t2) {
            const jerStatus = (r.JER_STATUS === "1") ? '<span class="text-success">Received</span>' : '<span class="text-danger">Pending</span>';
            t2.innerHTML += `<tr>
                <td>${r.FIR_NO}</td>
                <td>${r.ACT_SECTION}</td>
                <td>₹${r.sanctionedAmount}</td>
                <td>${jerStatus}</td>
            </tr>`;
        }

        // Module 3: To Process (Only if JER Received)
        if (r.JER_STATUS === "1" && t3) {
            r.payments.forEach((p, i) => {
                if (p.status === 'Approved' || p.status === 'Pending') {
                    t3.innerHTML += `<tr>
                        <td>${r.FIR_NO}</td>
                        <td>${r.VICTIM_PERSON_NAME}</td>
                        <td>${p.stage}</td>
                        <td>₹${p.amount}</td>
                        <td><span class="badge bg-secondary">${p.status}</span></td>
                        <td><button class="btn btn-warning btn-sm" onclick="processPayment(${r.id}, ${i})">Process</button></td>
                    </tr>`;
                }
            });
        }

        // Module 4: Transactions (Only if Processing)
        if (t4) {
            r.payments.forEach((p, i) => {
                if (p.status === 'Processing') {
                    t4.innerHTML += `<tr>
                        <td>${r.FIR_NO}</td>
                        <td>${r.VICTIM_PERSON_NAME}</td>
                        <td>${p.stage}</td>
                        <td>₹${p.amount}</td>
                        <td>
                            <div class="input-group input-group-sm mb-1">
                                <span class="input-group-text">Txn</span>
                                <input id="txn-${r.id}-${i}" placeholder="Transaction No" class="form-control">
                            </div>
                            <div class="input-group input-group-sm mb-1">
                                <span class="input-group-text">Batch</span>
                                <input id="batch-${r.id}-${i}" placeholder="Batch ID" class="form-control">
                            </div>
                            <div class="input-group input-group-sm mb-1">
                                <span class="input-group-text">Date</span>
                                <input type="date" id="date-${r.id}-${i}" class="form-control">
                            </div>
                            <button class="btn btn-success btn-sm w-100" onclick="saveTxn(${r.id}, ${i})">Save Details</button>
                        </td>
                    </tr>`;
                }
            });
        }
    });
}

function processPayment(id, idx) {
    const records = Storage.getRecords();
    const r = records.find(x => x.id === id);
    if(r && r.payments[idx]) {
        r.payments[idx].status = 'Processing';
        r.status = 'Processing ' + r.payments[idx].stage;
        Storage.saveRecords(records);
        renderFIRModules();
    }
}

function saveTxn(id, idx) {
    const txnId = document.getElementById(`txn-${id}-${idx}`).value;
    const batchId = document.getElementById(`batch-${id}-${idx}`).value;
    const date = document.getElementById(`date-${id}-${idx}`).value;

    if(!txnId || !batchId || !date) return alert('Please enter all transaction details');

    const records = Storage.getRecords();
    const r = records.find(x => x.id === id);
    if(r && r.payments[idx]) {
        r.payments[idx].status = 'Paid';
        r.payments[idx].txnId = txnId;
        r.payments[idx].batchId = batchId;
        r.payments[idx].date = date;

        // Update main status
        r.status = 'Paid ' + r.payments[idx].stage;

        // If Phase 1 paid, unlock Phase 2 (Simulator logic)
        if(r.payments[idx].stage.includes('Phase 1')) {
             // 50% chance to unlock Phase 2
             r.payments.push({
                "stage": "Phase 2 (50%)",
                "amount": r.payments[idx].amount * 2,
                "status": "Approved",
                "txnId": null, "batchId": null, "date": null
             });
        }

        Storage.saveRecords(records);
        renderFIRModules();
    }
}
