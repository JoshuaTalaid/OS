/* ===================== GLOBAL ELEMENTS ===================== */
const executeBtn = document.getElementById("executeBtn");
const abortBtn = document.getElementById("abortBtn");
const numProcessesInput = document.getElementById("numProcesses");
const processTableBody = document.getElementById("processTableBody");

const avgWTInput = document.querySelectorAll(".text-field")[1];
const avgTATInput = document.querySelectorAll(".text-field")[2];
const throughputInput = document.querySelectorAll(".text-field")[3];

const algorithm1 = document.getElementById("algorithm1");
const algorithm2 = document.getElementById("algorithm2");
const algorithm3 = document.getElementById("algorithm3");

const bars = {
    l1: document.getElementById("level1"),
    l2: document.getElementById("level2"),
    l3: document.getElementById("level3"),
    cpu: document.getElementById("CPUQueue")
};

const colors = [
    "#4CAF50", "#81D4FA", "#FFD54F",
    "#FFB74D", "#BA68C8", "#64B5F6", "#AED581"
];

let abortExecution = false;
let runningProcess = null;

/* ===================== BUTTON STATES ===================== */
function setRunningState() {
    executeBtn.disabled = true;
    abortBtn.disabled = false;
}

function setIdleState() {
    executeBtn.disabled = false;
    abortBtn.disabled = true;
}

/* ===================== TABLE GENERATION ===================== */
numProcessesInput.addEventListener("input", () => {
    const n = parseInt(numProcessesInput.value);
    processTableBody.innerHTML = "";
    if (!n || n <= 0) return;

    for (let i = 1; i <= n; i++) {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>P${i}</td>
            <td><input type="number" min="0" value="${Math.floor(Math.random() * 100) + 1}"></td>
            <td><input type="number" min="1" value="${Math.floor(Math.random() * 1000) + 1}"></td>
            <td><input type="number" min="1" value="${Math.floor(Math.random() * 10) + 1}"></td>
            <td><input type="number" min="1" max="3" value="${Math.floor(Math.random() * 3) + 1}"></td>
        `;
        processTableBody.appendChild(row);
    }
});

/* ===================== PROCESS DATA ===================== */
function getProcesses() {
    const rows = processTableBody.querySelectorAll("tr");
    if (!rows.length) throw new Error("Please define at least one process.");

    return [...rows].map((row, i) => {
        const inputs = row.querySelectorAll("input");

        const arrival = +inputs[0].value;
        const burst = +inputs[1].value;
        const priority = +inputs[2].value;
        const level = parseInt(inputs[3].value, 10);

        if (![1, 2, 3].includes(level)) {
            throw new Error(`Invalid queue level for P${i + 1}.`);
        }

        if (burst <= 0) {
            throw new Error(`Burst time must be greater than 0 for P${i + 1}`);
        }

        return {
            name: `P${i + 1}`,
            arrival,
            burst,
            priority,
            level,
            color: colors[i % colors.length],
            executed: false,
            enqueued: false,
            completionTime: 0
        };
    });
}

/* ===================== SORTING ===================== */
function sortQueue(queue, algo) {
    const q = [...queue];
    if (algo === "FCFS") q.sort((a, b) => a.arrival - b.arrival);
    if (algo === "SJF") q.sort((a, b) => a.burst - b.burst);
    if (algo === "Priority") q.sort((a, b) => a.priority - b.priority);
    return q;
}

/* ===================== EXECUTION TIMING ===================== */
async function executeProcess(process) {
    await new Promise(res => setTimeout(res, process.burst));
    return !abortExecution;
}

/* ===================== RENDER BLOCK ===================== */
function renderExecutionBlock(process, bar) {
    const block = document.createElement("div");
    block.style.flex = process.burst;
    block.style.background = process.color;
    block.style.display = "flex";
    block.style.alignItems = "center";
    block.style.justifyContent = "center";
    block.style.fontWeight = "bold";
    block.textContent = process.name;
    bar.appendChild(block);
}

/* ===================== TIME MARKERS ===================== */
function renderTimeRow(bar, executed) {
    const timeRow = bar.nextElementSibling;
    timeRow.innerHTML = "";

    let total = executed.reduce((s, p) => s + p.burst, 0);
    let elapsed = 0;

    if (!total) return;

    addMarker(timeRow, 0, "0 ms");

    executed.forEach(p => {
        elapsed += p.burst;
        addMarker(timeRow, (elapsed / total) * 100, `${elapsed} ms`);
    });
}

function addMarker(container, percent, label) {
    const m = document.createElement("div");
    m.className = "time-marker";
    m.style.left = percent + "%";
    m.textContent = label;
    container.appendChild(m);
}

/* ===================== ARRIVALS (LEVELS = READY QUEUES) ===================== */
function enqueueArrivals(processes, time) {

    // Group newly arrived processes by level
    const arrivalsByLevel = { 1: [], 2: [], 3: [] };

    processes.forEach(p => {
        if (!p.executed && !p.enqueued && p.arrival <= time) {
            arrivalsByLevel[p.level].push(p);
        }
    });

    // Render per level using THAT LEVEL'S ALGORITHM
    [1, 2, 3].forEach(level => {

        const algo =
            level === 1 ? algorithm1.value :
            level === 2 ? algorithm2.value :
            algorithm3.value;

        const sorted = sortQueue(arrivalsByLevel[level], algo);

        sorted.forEach(p => {
            const bar =
                level === 1 ? bars.l1 :
                level === 2 ? bars.l2 :
                bars.l3;

            renderExecutionBlock(p, bar);
            p.enqueued = true;
        });
    });
}



/* ===================== SELECTION ===================== */
function selectNextProcess(processes) {

    const pick = (level, algo) => {
        const q = processes.filter(
            p => p.level === level && p.enqueued && !p.executed
        );
        return q.length ? sortQueue(q, algo)[0] : null;
    };

    return (
        pick(1, algorithm1.value) ||
        pick(2, algorithm2.value) ||
        pick(3, algorithm3.value)
    );
}

/* ===================== METRICS ===================== */
function calculateMetrics(processes, cpuBusyTime) {
    let wt = 0, tat = 0;

    processes.forEach(p => {
        const t = p.completionTime - p.arrival;
        tat += t;
        wt += t - p.burst;
    });

    avgWTInput.value = (wt / processes.length).toFixed(2) + " ms";
    avgTATInput.value = (tat / processes.length).toFixed(2) + " ms";
    throughputInput.value =
        cpuBusyTime ? (processes.length / cpuBusyTime).toFixed(4) : "0";
}

/* ===================== ARRIVAL TIME ROW ===================== */
function renderArrivalTimeRow(bar, processes) {
    const timeRow = bar.nextElementSibling;
    timeRow.innerHTML = "";

    if (!processes.length) return;

    // Sort by arrival
    const sorted = [...processes].sort((a, b) => a.arrival - b.arrival);

    const blocks = bar.children;
    if (!blocks.length) return;

    const barRect = bar.getBoundingClientRect();

    sorted.forEach((p, i) => {
        const block = blocks[i];
        if (!block) return;

        const blockRect = block.getBoundingClientRect();
        const leftPx = blockRect.left - barRect.left;
        const percent = (leftPx / barRect.width) * 100;

        addMarker(timeRow, percent, `${p.arrival} ms`);
    });
}

/* ===================== EXECUTE ===================== */
executeBtn.addEventListener("click", async () => {

    if (!algorithm1.value || !algorithm2.value || !algorithm3.value) {
        alert("Please select a scheduling algorithm for all levels.");
        return;
    }

    try {
        Object.values(bars).forEach(b => {
            b.innerHTML = "";
            b.nextElementSibling.innerHTML = "";
        });

        abortExecution = false;
        runningProcess = null;
        setRunningState();

        const processes = getProcesses();
        const executedCPU = [];

        const levelGroups = {
            l1: processes.filter(p => p.level === 1),
            l2: processes.filter(p => p.level === 2),
            l3: processes.filter(p => p.level === 3)
        };

        let time = Math.min(...processes.map(p => p.arrival));
        let cpuBusyTime = 0;

        while (processes.some(p => !p.executed)) {

            if (abortExecution) break;

            enqueueArrivals(processes, time);
            runningProcess = selectNextProcess(processes);

            if (!runningProcess) {
                time++;
                continue;
            }

            const levelBar =
                runningProcess.level === 1 ? bars.l1 :
                runningProcess.level === 2 ? bars.l2 :
                bars.l3;

            await executeProcess(runningProcess);

            renderExecutionBlock(runningProcess, bars.cpu);

            time += runningProcess.burst;
            cpuBusyTime += runningProcess.burst;

            runningProcess.executed = true;
            runningProcess.completionTime = time;
            executedCPU.push(runningProcess);
        }

        renderArrivalTimeRow(bars.l1, levelGroups.l1);
        renderArrivalTimeRow(bars.l2, levelGroups.l2);
        renderArrivalTimeRow(bars.l3, levelGroups.l3);
        renderTimeRow(bars.cpu, executedCPU);

        calculateMetrics(processes, cpuBusyTime);
        setIdleState();

    } catch (err) {
        alert(err.message);
        setIdleState();
    }
});

/* ===================== ABORT ===================== */
abortBtn.addEventListener("click", () => {
    abortExecution = true;
    runningProcess = null;

    Object.values(bars).forEach(b => {
        b.innerHTML = "";
        b.nextElementSibling.innerHTML = "";
    });

    avgWTInput.value = "";
    avgTATInput.value = "";
    throughputInput.value = "";
    setIdleState();
});
