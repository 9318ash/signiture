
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

const isLocalTest = new URLSearchParams(location.search).get("test") === "1";
const submitButton = form.querySelector('button[type="submit"]');

// 제출 함수
form.addEventListener("submit", async event => {
    event.preventDefault();

    if (!isLocalTest) {
        showStatus("현재 실제 접수가 비활성화되어 있습니다.", false);
        return;
    }

    const school = document.getElementById("school").value.trim();
    const name = document.getElementById("name").value.trim();
    const phone = document.getElementById("phone").value.trim();

    if (school !== "테스트고등학교" || name !== "테스트" ||
        phone !== "000-0000-0000") {
        showStatus("지정된 가상 정보로만 테스트할 수 있습니다.", false);
        return;
    }

    if (!hasSignature) {
        showStatus("테스트용 낙서를 그려주세요.", false);
        return;
    }

    if (![...agreements].every(item => item.checked)) {
        showStatus("필수 동의 항목을 확인해주세요.", false);
        return;
    }

    const token = prompt("테스트용 임시 인증 코드를 입력하세요.");
    if (!token) return;

    submitButton.disabled = true;
    showStatus("저장 테스트 중...", false);

    let saved = false;

    try {
        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/submit-form`,
            {
                method: "POST",
                headers: {
                    apikey: SUPABASE_KEY,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    mode: "synthetic-demo",
                    test_token: token
                })
            }
        );

        const data = await response.json();
        saved = response.ok && data.success === true;
        showStatus(data.message || data.error || "테스트 실패", saved);

    } catch (error) {
        showStatus("서버 연결 실패: " + error.message, false);
    } finally {
        submitButton.disabled = saved || !isLocalTest;
    }
});

// 상태 메시지 표시
function showStatus(message, success) {
    status.textContent = message;
    status.style.color = success ? "#15803d" : "#dc2626";
}

// 서버 연결 확인
async function checkServerStatus() {
    const inputs = form.querySelectorAll("input, button, textarea, select");
    inputs.forEach(element => element.disabled = true);
    canvas.style.pointerEvents = "none";

    showStatus("서버 상태 확인 중...", false);

    try {
        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/submit-form`,
            {
                method: "GET",
                headers: { apikey: SUPABASE_KEY }
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const count = document.getElementById("publicCount");

        if (count) {
            if (Number.isSafeInteger(data.public_total) && data.public_total >= 0) {
                count.textContent = data.public_total.toLocaleString("ko-KR") + "명";
            } else {
                count.textContent = "집계 준비 중";
            }
        }

        if (isLocalTest) {
            inputs.forEach(element => element.disabled = false);
            canvas.style.pointerEvents = "auto";
            showStatus("로컬 테스트 모드입니다. 가상 데이터를 입력하세요.", true);
        } else {
            showStatus(data.message || "현재 접수가 비활성화되어 있습니다.", false);
        }

    } catch (error) {
        showStatus("서버 연결 실패: " + error.message, false);
    }
}

checkServerStatus();
