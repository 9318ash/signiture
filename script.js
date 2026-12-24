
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
agreeAll.addEventListener("change", () => {
    agreements.forEach(checkbox => {
        checkbox.checked = agreeAll.checked;
    });

    agreeAll.indeterminate = false;
});

// 개별 동의
agreements.forEach(checkbox => {
    checkbox.addEventListener("change", () => {
        const items = [...agreements];

        agreeAll.checked = items.every(
            item => item.checked
        );

        agreeAll.indeterminate =
            items.some(item => item.checked) &&
            !agreeAll.checked;
    });
});

// 제출 테스트
form.addEventListener("submit", event => {
    event.preventDefault();

    const school = document.getElementById("school").value.trim();
    const name = document.getElementById("name").value.trim();
    const phone = document.getElementById("phone").value.trim();

    if (!school || !name || !phone) {
        showStatus("모든 정보를 입력해주세요.", false);
        return;
    }

    if (!/^\+?[\d\s-]{8,20}$/.test(phone)) {
        showStatus("전화번호 형식을 확인해주세요.", false);
        return;
    }

    if (!hasSignature) {
        showStatus("자필 서명을 작성해주세요.", false);
        return;
    }

    if (![...agreements].every(item => item.checked)) {
        showStatus("필수 동의 항목을 확인해주세요.", false);
        return;
    }

    showStatus(
        "입력값 검증 완료. 현재 테스트 모드로 데이터는 저장되지 않습니다.",
        true
    );
});

function showStatus(message, success) {
    status.textContent = message;
    status.style.color = success ? "#15803d" : "#dc2626";
}
