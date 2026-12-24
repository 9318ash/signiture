
const canvas = document.getElementById("signatureCanvas");
const ctx = canvas.getContext("2d");

const form = document.getElementById("signatureForm");
const agreeAll = document.getElementById("agreeAll");
const agreements = document.querySelectorAll(".required-agreement");
const status = document.getElementById("status");

let drawing = false;
let hasSignature = false;

// 캔버스 해상도 설정
function setupCanvas() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;

    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
}

setupCanvas();

// 마우스 및 터치 좌표
function getPosition(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}

// 서명 시작
canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;

    event.preventDefault();

    drawing = true;

    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event);

    ctx.beginPath();
    ctx.moveTo(position.x, position.y);
});

// 서명 그리기
canvas.addEventListener("pointermove", event => {
    if (!drawing) return;

    const position = getPosition(event);

    ctx.lineTo(position.x, position.y);
    ctx.stroke();

    hasSignature = true;
});

// 서명 종료
function stopDrawing() {
    drawing = false;
    ctx.beginPath();
}

canvas.addEventListener("pointerup", stopDrawing);
canvas.addEventListener("pointercancel", stopDrawing);
canvas.addEventListener("lostpointercapture", stopDrawing);

// 서명 초기화
document.getElementById("clearSignature")
    .addEventListener("click", () => {
        ctx.clearRect(
            0,
            0,
            canvas.clientWidth,
            canvas.clientHeight
        );

        hasSignature = false;
    });

// 전체 동의
const ordinaryAgreements = [...agreements].filter(
    checkbox => !checkbox.classList.contains("sensitive-agreement")
);

agreeAll.addEventListener("change", () => {
    ordinaryAgreements.forEach(checkbox => {
        checkbox.checked = agreeAll.checked;
    });
    agreeAll.indeterminate = false;
});

ordinaryAgreements.forEach(checkbox => {
    checkbox.addEventListener("change", () => {
        agreeAll.checked = ordinaryAgreements.every(
            item => item.checked
        );
        agreeAll.indeterminate = ordinaryAgreements.some(
            item => item.checked
        ) && !agreeAll.checked;
    });
});

// 제출 테스트
const SUPABASE_URL = "https://inalrykseagwfgphsdhp.supabase.co";
const SUPABASE_KEY = "sb_publishable_YX3BcIWZMMNrKbITV0GTRg_nAcuYm0k";
const NOTICE_VERSION = "2026-12-24-v1";

let acceptingSubmissions = false;
const submitButton = form.querySelector('button[type="submit"]');

function showStatus(message, success) {
    status.textContent = message;
    status.style.color = success ? "#15803d" : "#dc2626";
}

function setFormEnabled(enabled) {
    form.querySelectorAll("input, button, textarea, select")
        .forEach(element => element.disabled = !enabled);
    canvas.style.pointerEvents = enabled ? "auto" : "none";
}

function getSignatureImage() {
    const image = document.createElement("canvas");
    const scale = Math.min(1, 1000 / canvas.width, 500 / canvas.height);
    image.width = Math.max(1, Math.round(canvas.width * scale));
    image.height = Math.max(1, Math.round(canvas.height * scale));
    const imageCtx = image.getContext("2d");
    imageCtx.drawImage(canvas, 0, 0, image.width, image.height);
    return image.toDataURL("image/png");
}

async function checkServerStatus() {
    setFormEnabled(false);
    acceptingSubmissions = false;

    try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-form`, {
            headers: { apikey: SUPABASE_KEY },
            cache: "no-store"
        });
        if (!response.ok) throw new Error("서버 오류");
        const data = await response.json();

        const count = document.getElementById("publicCount");
        if (count) {
            count.textContent = Number.isSafeInteger(data.public_total)
                ? data.public_total.toLocaleString("ko-KR") + "건"
                : data.public_count_label || "집계 준비 중";
        }

        acceptingSubmissions = data.accepting_submissions === true &&
            data.notice_version === NOTICE_VERSION;
        setFormEnabled(acceptingSubmissions);

        const notice = document.getElementById("intakeNotice");
        if (notice) notice.textContent = acceptingSubmissions
            ? "안내문을 읽고 자발적으로 참여해 주세요."
            : "현재 서명 접수 준비 중입니다.";

        showStatus(acceptingSubmissions ? "현재 접수 중입니다." : "현재 접수 준비 중입니다.", acceptingSubmissions);
    } catch {
        showStatus("서버 연결 실패. 잠시 후 다시 시도해주세요.", false);
    }
}

// 실제 제출
form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!acceptingSubmissions || submitButton.disabled) return;

    const school = document.getElementById("school").value.trim();
    const name = document.getElementById("name").value.trim();
    const phone = document.getElementById("phone").value.trim().replace(/[\s-]/g, "");

    if (!school || !name || !/^\+?\d{8,15}$/.test(phone) || !hasSignature ||
        ![...agreements].every(item => item.checked)) {
        showStatus("정보, 서명, 필수 동의 항목을 확인해주세요.", false);
        return;
    }

    const submission = {
        school, name, phone,
        signature: getSignatureImage(),
        consent_collection: document.getElementById("agreeCollection").checked,
        consent_third_party: document.getElementById("agreeThirdParty").checked,
        consent_sensitive_collection: document.getElementById("agreeSensitiveCollection").checked,
        consent_sensitive_third_party: document.getElementById("agreeSensitiveThirdParty").checked,
        notice_version: NOTICE_VERSION
    };

    submitButton.disabled = true;
    showStatus("서명 제출 중...", false);

    try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-form`, {
            method: "POST",
            headers: {
                apikey: SUPABASE_KEY,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(submission)
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
            throw new Error(data.error || "제출 실패");
        }

        form.reset();
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
        hasSignature = false;
        agreeAll.indeterminate = false;
        setFormEnabled(false);
        showStatus(data.message, true);
    } catch (error) {
        submitButton.disabled = false;
        showStatus(error.message || "제출에 실패했습니다.", false);
    }
});

checkServerStatus();
