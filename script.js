// Navigation Elements
const landingPage = document.getElementById('landing-page');
const inputPage = document.getElementById('input-page');
const dashboardPage = document.getElementById('dashboard-page');

// Buttons
const btnGetStarted = document.getElementById('btn-get-started');
const btnBack = document.getElementById('btn-back-1');
const form = document.getElementById('prediction-form');
const btnNew = document.getElementById('btn-new-prediction');

// Chart Instance
let chartInstance = null;

// Page Transitions
function showView(viewElement) {
    document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
    setTimeout(() => {
        viewElement.classList.add('active');
    }, 100);
}

btnGetStarted.addEventListener('click', () => showView(inputPage));
btnBack.addEventListener('click', () => showView(landingPage));
btnNew.addEventListener('click', () => {
    form.reset();
    showView(inputPage);
});

// Update gauges using conic gradients
function updateGauge(id, value, maxVal, color) {
    const el = document.getElementById(`gauge-${id}`);
    const text = document.getElementById(`val-${id}`);
    
    // Normalizing to percentage
    let percentage = (value / maxVal) * 100;
    if (percentage > 100) percentage = 100;
    
    el.style.background = `conic-gradient(${color} ${percentage}%, rgba(255,255,255,0.1) 0%)`;
    text.innerText = value;
}

// Logic to simulate ML classifications
function analyzeParameter(val, minSafe, maxSafe) {
    return (val >= minSafe && val <= maxSafe);
}

// Process Form Submission
form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const ph = parseFloat(document.getElementById('ph').value);
    const turbidity = parseFloat(document.getElementById('turbidity').value);
    const dissolvedOxygen = parseFloat(document.getElementById('do').value);
    
    runPrediction(ph, turbidity, dissolvedOxygen);
    showView(dashboardPage);
});

function runPrediction(ph, turb, dOxygen) {
    // 1. Update Gauges
    // Adjust colors based on safety
    const phColor = (ph >= 6.5 && ph <= 8.5) ? '#00d4ff' : '#ff3366';
    const turbColor = (turb <= 5.0) ? '#00d4ff' : '#ff3366';
    const doColor = (dOxygen >= 6.0) ? '#00d4ff' : '#ff3366';

    updateGauge('ph', ph, 14, phColor);
    updateGauge('turbidity', turb, 10, turbColor);
    updateGauge('do', dOxygen, 15, doColor);

    // 2. Machine Learning Simulation
    // True = Safe, False = Unsafe
    let paramIsSafe = {
        ph: analyzeParameter(ph, 6.5, 8.5),
        turbidity: analyzeParameter(turb, 0, 5.0),
        oxygen: analyzeParameter(dOxygen, 6.0, 20.0)
    };

    let totalAnomalies = Object.values(paramIsSafe).filter(x => x === false).length;

    // Simulate models
    // Random Forest is strict
    let rf_safe = totalAnomalies === 0;
    // SVM might be more lenient sometimes, but let's make it logic-driven
    let svm_safe = totalAnomalies <= 1 && paramIsSafe.oxygen; 
    // XGBoost puts heavy weight on turbidity and ph
    let xgb_safe = paramIsSafe.ph && paramIsSafe.turbidity;

    // Exception randomizer to simulate variance
    if(turb > 4.5 && turb <= 5.0) xgb_safe = false;
    if(dOxygen < 6.5 && dOxygen >= 6.0) svm_safe = false;

    // Render Badges
    const updateBadge = (id, isSafe) => {
        const el = document.getElementById(id);
        el.innerText = isSafe ? "SAFE" : "UNSAFE";
        el.className = 'model-status ' + (isSafe ? 'status-safe' : 'status-unsafe');
        return isSafe ? 1 : 0;
    };

    let rf_s = updateBadge('rf-res', rf_safe);
    let svm_s = updateBadge('svm-res', svm_safe);
    let xgb_s = updateBadge('xgb-res', xgb_safe);

    // 3. Hybrid Voting
    let votesForSafe = rf_s + svm_s + xgb_s;
    let finalSafe = votesForSafe >= 2;
    let confidence = Math.round((Math.max(votesForSafe, 3 - votesForSafe) / 3) * 100);

    const alertCard = document.getElementById('main-alert');
    const resultObj = document.getElementById('hybrid-result');
    const confScore = document.querySelector('#confidence-score span');
    const alertMsg = document.getElementById('alert-msg');
    const iconObj = document.querySelector('#status-icon i');

    confScore.innerText = `${confidence}%`;

    if (finalSafe) {
        alertCard.className = 'glass-card alert-card is-safe';
        resultObj.innerText = 'SAFE';
        alertMsg.innerText = 'Water quality is within acceptable parameters. Safe for processing / usage.';
        iconObj.className = 'fa-solid fa-check-double';
    } else {
        alertCard.className = 'glass-card alert-card is-unsafe';
        resultObj.innerText = 'UNSAFE';
        alertMsg.innerText = 'Immediate Action Required. Critical thresholds exceeded.';
        iconObj.className = 'fa-solid fa-triangle-exclamation';
    }

    // 4. XAI Integration
    generateXAI(paramIsSafe, ph, turb, dOxygen);

    // 5. Chart
    renderChart(rf_safe, svm_safe, xgb_safe);
}

function generateXAI(params, ph, turb, d_o) {
    const textContainer = document.getElementById('xai-text');
    let reasons = [];

    if(!params.ph) reasons.push(`<strong>Abnormal pH (${ph}):</strong> ${ph < 6.5 ? 'Highly acidic' : 'Highly alkaline'} indicating potential chemical contamination or algae bloom.`);
    if(!params.turbidity) reasons.push(`<strong>High Turbidity (${turb} NTU):</strong> Exceeds 5.0 NTU. Indicates high suspended solid matter, possibly from soil erosion or runoff, interfering with disinfection.`);
    if(!params.oxygen) reasons.push(`<strong>Low Dissolved Oxygen (${d_o} mg/L):</strong> Below 6.0 mg/L threshold. Threatens aquatic life and suggests high bacterial biological oxygen demand (BOD).`);

    if(reasons.length === 0) {
        textContainer.innerHTML = "<p>All measured parameters fall within optimal historical distribution limits. The ensemble models agree there are no statistical anomalies.</p>";
    } else {
        textContainer.innerHTML = `<p class="xai-critical">The hybrid model flagged the sample as unsafe primarily due to:</p><ul style="margin-left:20px;margin-top:10px;"><li>` + reasons.join("</li><li>") + `</li></ul>`;
    }
}

function renderChart(rf, svm, xgb) {
    const ctx = document.getElementById('modelChart').getContext('2d');
    
    // Convert boolean to probability format for visual impact
    const getProb = (safe) => safe ? (80 + Math.random()*15) : (10 + Math.random()*20);
    
    const dataSafe = [
        rf ? getProb(true) : getProb(false),
        svm ? getProb(true) : getProb(false),
        xgb ? getProb(true) : getProb(false),
    ];

    if(chartInstance) {
        chartInstance.destroy();
    }

    Chart.defaults.color = '#8a9bb2';

    chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Random Forest', 'SVM Engine', 'XGBoost'],
            datasets: [{
                label: 'Safety Probability %',
                data: dataSafe,
                backgroundColor: dataSafe.map(v => v > 50 ? 'rgba(0, 255, 136, 0.6)' : 'rgba(255, 51, 102, 0.6)'),
                borderColor: dataSafe.map(v => v > 50 ? '#00ff88' : '#ff3366'),
                borderWidth: 2,
                borderRadius: 5,
                hoverBackgroundColor: dataSafe.map(v => v > 50 ? 'rgba(0, 255, 136, 0.8)' : 'rgba(255, 51, 102, 0.8)')
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    grid: {
                        color: 'rgba(255,255,255,0.05)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.8)',
                    titleFont: { family: 'Outfit' },
                    bodyFont: { family: 'Outfit' }
                }
            }
        }
    });
}
