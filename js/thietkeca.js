/**
 * fishRenderer.js
 * Bộ render 5 loài cá phong cách Disney / Insaniquarium bằng Canvas 2D
 * Loại cá hỗ trợ: 'goldfish', 'clownfish', 'betta', 'neon', 'platy'
 */

const FishRenderer = (function () {
  // Vẽ mắt to long lanh phong cách Disney / Insaniquarium
  function drawDisneyEye(ctx, x, y, radius, irisColor = '#4a2311', isBlinking = false) {
    ctx.save();
    ctx.translate(x, y);

    if (isBlinking) {
      ctx.beginPath();
      ctx.strokeStyle = '#3b1c0c';
      ctx.lineWidth = Math.max(1.5, radius * 0.25);
      ctx.lineCap = 'round';
      ctx.arc(0, 0, radius * 0.85, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Lòng trắng
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(1, radius * 0.14);
    ctx.strokeStyle = '#3a1d0d';
    ctx.stroke();

    // Tròng mắt (gradient tạo chiều sâu)
    const irisGrad = ctx.createRadialGradient(
      radius * 0.1, -radius * 0.1, radius * 0.1,
      radius * 0.1, 0, radius * 0.72
    );
    irisGrad.addColorStop(0, irisColor);
    irisGrad.addColorStop(1, '#1a0a04');

    ctx.beginPath();
    ctx.arc(radius * 0.12, 0, radius * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Đốm sáng lớn (catchlight)
    ctx.beginPath();
    ctx.arc(-radius * 0.15, -radius * 0.28, radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Đốm sáng nhỏ
    ctx.beginPath();
    ctx.arc(radius * 0.35, radius * 0.22, radius * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();

    ctx.restore();
  }

  // Vẽ miệng cười dễ thương
  function drawSmile(ctx, x, y, size = 1, strokeColor = '#4a1f0a') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, 7, 13, 2);
    ctx.quadraticCurveTo(6, 13, 0, 0);
    ctx.fillStyle = '#ff6b7a';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
    ctx.restore();
  }

  // Vẽ má hồng
  function drawBlush(ctx, x, y, rx, ry) {
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rx);
    grad.addColorStop(0, 'rgba(255, 105, 135, 0.55)');
    grad.addColorStop(1, 'rgba(255, 105, 135, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Vẽ các tia vây mềm mại
  function drawFinRays(ctx, lines, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    lines.forEach(([x1, y1, cx, cy, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
    });
    ctx.restore();
  }

  // 1. CÁ VÀNG (Goldfish)
  function drawGoldfish(ctx, t, opts) {
    const wag = Math.sin(t * 7) * 6;
    const finBeat = Math.sin(t * 7 + 1) * 0.22;

    // Vây đuôi kép xòe mềm
    ctx.save();
    ctx.translate(-32, 0);
    ctx.rotate(wag * 0.03);
    const tailGrad = ctx.createLinearGradient(0, 0, -34, 0);
    tailGrad.addColorStop(0, '#ff8c1a');
    tailGrad.addColorStop(1, '#ffd966');
    ctx.fillStyle = tailGrad;
    ctx.strokeStyle = '#9e4700';
    ctx.lineWidth = 2;

    // Thùy trên
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(-16, -24 + wag * 0.4, -30, -28 + wag, -36, -16 + wag);
    ctx.bezierCurveTo(-30, -4 + wag * 0.5, -18, -2, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Thùy dưới
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(-18, 22 + wag * 0.4, -28, 30 + wag, -32, 18 + wag);
    ctx.bezierCurveTo(-24, 6 + wag * 0.5, -14, 2, 0, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawFinRays(ctx, [
      [-2, -2, -16, -14 + wag * 0.4, -31, -15 + wag],
      [-2, -1, -14, -8 + wag * 0.3, -27, -6 + wag * 0.6],
      [-2, 2, -14, 14 + wag * 0.4, -28, 17 + wag],
    ], 'rgba(180, 85, 0, 0.45)');
    ctx.restore();

    // Vây lưng
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.bezierCurveTo(-12, -40, 8, -44, 16, -24);
    ctx.closePath();
    ctx.fillStyle = '#ffb347';
    ctx.fill();
    ctx.strokeStyle = '#9e4700';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vây bụng dưới
    ctx.beginPath();
    ctx.moveTo(-6, 24);
    ctx.bezierCurveTo(-10, 42, 4, 42, 6, 22);
    ctx.closePath();
    ctx.fillStyle = '#ffb347';
    ctx.fill();
    ctx.stroke();

    // Thân cá tròn mũm mĩm
    const bodyGrad = ctx.createRadialGradient(8, -10, 4, 0, 0, 42);
    bodyGrad.addColorStop(0, '#ffe07d');
    bodyGrad.addColorStop(0.45, '#ff9d2e');
    bodyGrad.addColorStop(1, '#e65c00');

    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 28, 0, 0, Math.PI * 2);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = '#9e4700';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Ánh sáng bóng trên lưng
    ctx.beginPath();
    ctx.ellipse(4, -15, 18, 7, -0.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fill();

    // Vây ngực đập nhẹ
    ctx.save();
    ctx.translate(4, 10);
    ctx.rotate(finBeat);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-10, 14, -22, 16, -18, 4);
    ctx.bezierCurveTo(-12, -2, -4, -2, 0, 0);
    ctx.fillStyle = '#ffc266';
    ctx.fill();
    ctx.strokeStyle = '#9e4700';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Mặt cá (có thể ẩn nếu dùng face-swap)
    if (!opts.hideFace) {
      drawBlush(ctx, 18, 10, 8, 5);
      drawDisneyEye(ctx, 20, -4, 8.5, '#5c2c0e', opts.isBlinking);
      drawSmile(ctx, 26, 7, 0.85, '#6e2800');
    }
  }

  // 2. CÁ HỀ (Clownfish)
  function drawClownfish(ctx, t, opts) {
    const wag = Math.sin(t * 8) * 5;
    const finBeat = Math.sin(t * 8 + 1) * 0.25;

    // Vây đuôi tròn viền đen
    ctx.save();
    ctx.translate(-30, 0);
    ctx.rotate(wag * 0.03);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(-14, -20 + wag, -26, -18 + wag, -26, wag);
    ctx.bezierCurveTo(-26, 18 + wag, -14, 20 + wag, 0, 6);
    ctx.closePath();
    ctx.fillStyle = '#ff6a00';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#1f120b';
    ctx.stroke();
    ctx.restore();

    // Vây lưng
    ctx.beginPath();
    ctx.moveTo(-16, -20);
    ctx.bezierCurveTo(-10, -35, 10, -36, 16, -20);
    ctx.closePath();
    ctx.fillStyle = '#ff6a00';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1f120b';
    ctx.stroke();

    // Vây bụng dưới
    ctx.beginPath();
    ctx.moveTo(-4, 22);
    ctx.bezierCurveTo(-8, 34, 6, 34, 8, 20);
    ctx.closePath();
    ctx.fillStyle = '#ff6a00';
    ctx.fill();
    ctx.stroke();

    // Thân cá
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 35, 24, 0, 0, Math.PI * 2);
    const bodyGrad = ctx.createRadialGradient(8, -8, 4, 0, 0, 38);
    bodyGrad.addColorStop(0, '#ff9933');
    bodyGrad.addColorStop(0.55, '#ff5e00');
    bodyGrad.addColorStop(1, '#cc3300');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.clip(); // Clip để vẽ 3 sọc trắng nằm gọn trong thân

    // 3 sọc trắng đặc trưng có viền đen
    const drawStripe = (x, width, bend) => {
      ctx.beginPath();
      ctx.moveTo(x, -30);
      ctx.quadraticCurveTo(x + bend, 0, x, 30);
      ctx.lineTo(x + width, 30);
      ctx.quadraticCurveTo(x + width + bend, 0, x + width, -30);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#1f120b';
      ctx.stroke();
    };

    drawStripe(10, 9, -6);   // Sọc đầu
    drawStripe(-11, 10, -4); // Sọc giữa
    drawStripe(-29, 7, -3);  // Sọc đuôi
    ctx.restore();

    // Viền ngoài thân cá
    ctx.beginPath();
    ctx.ellipse(0, 0, 35, 24, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#1f120b';
    ctx.stroke();

    // Vây ngực viền đen
    ctx.save();
    ctx.translate(4, 10);
    ctx.rotate(finBeat);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-6, 14, -18, 14, -14, 2);
    ctx.closePath();
    ctx.fillStyle = '#ff6a00';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#1f120b';
    ctx.stroke();
    ctx.restore();

    if (!opts.hideFace) {
      drawBlush(ctx, 19, 8, 6, 4);
      drawDisneyEye(ctx, 21, -4, 7.8, '#4a2008', opts.isBlinking);
      drawSmile(ctx, 25, 6, 0.78, '#2b1005');
    }
  }

  // 3. CÁ BETA (Betta)
  function drawBetta(ctx, t, opts) {
    const wave = Math.sin(t * 5) * 8;
    const wave2 = Math.cos(t * 5) * 6;

    const finGrad = ctx.createLinearGradient(0, 0, -45, 0);
    finGrad.addColorStop(0, '#1f4ea8');
    finGrad.addColorStop(0.35, '#e62e4d');
    finGrad.addColorStop(1, '#3b7cff');

    // Đuôi Halfmoon xòe rộng lượn sóng
    ctx.save();
    ctx.translate(-22, 0);
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(-18, -34 + wave * 0.6, -42, -30 + wave, -44, -6 + wave * 0.5);
    ctx.bezierCurveTo(-48, 12 + wave2, -38, 36 + wave, -16, 28 + wave2 * 0.5);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fillStyle = finGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#162859';
    ctx.stroke();

    drawFinRays(ctx, [
      [0, -2, -20, -18 + wave * 0.5, -40, -16 + wave],
      [0, 0, -22, -4 + wave * 0.3, -43, -2 + wave * 0.6],
      [0, 2, -20, 12 + wave2 * 0.4, -40, 14 + wave2],
      [0, 4, -14, 22 + wave2 * 0.4, -28, 25 + wave],
    ], 'rgba(255, 255, 255, 0.3)');
    ctx.restore();

    // Vây lưng thướt tha
    ctx.beginPath();
    ctx.moveTo(4, -15);
    ctx.bezierCurveTo(-6, -42 + wave2 * 0.5, -26, -44 + wave * 0.5, -28, -22);
    ctx.lineTo(-16, -12);
    ctx.closePath();
    ctx.fillStyle = finGrad;
    ctx.fill();
    ctx.strokeStyle = '#162859';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Vây hậu môn (dưới bụng) dài
    ctx.beginPath();
    ctx.moveTo(6, 14);
    ctx.bezierCurveTo(4, 38 - wave2 * 0.4, -16, 44 - wave * 0.5, -24, 26);
    ctx.lineTo(-16, 10);
    ctx.closePath();
    ctx.fillStyle = finGrad;
    ctx.fill();
    ctx.stroke();

    // Thân cá Betta xanh ánh kim
    const bodyGrad = ctx.createLinearGradient(0, -18, 0, 18);
    bodyGrad.addColorStop(0, '#59a6ff');
    bodyGrad.addColorStop(0.5, '#1e58c2');
    bodyGrad.addColorStop(1, '#c92a42');

    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.bezierCurveTo(18, -20, -16, -18, -24, 0);
    ctx.bezierCurveTo(-16, 18, 18, 20, 30, 0);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#12224d';
    ctx.stroke();

    // Ánh lấp lánh trên thân
    ctx.beginPath();
    ctx.ellipse(2, -7, 14, 4, -0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fill();

    // Vây ngực đỏ xanh nhỏ
    ctx.save();
    ctx.translate(6, 6);
    ctx.rotate(Math.sin(t * 9) * 0.25);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-6, 10, -14, 10, -10, 0);
    ctx.closePath();
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.strokeStyle = '#162859';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    if (!opts.hideFace) {
      drawBlush(ctx, 16, 6, 5, 3.5);
      drawDisneyEye(ctx, 18, -3, 6.2, '#0a214a', opts.isBlinking);
      // Miệng Betta nhỏ chúm chím
      ctx.beginPath();
      ctx.moveTo(29, 0);
      ctx.quadraticCurveTo(25, 3, 22, 1);
      ctx.strokeStyle = '#0e1d40';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // 4. CÁ NEON (Neon Tetra)
  function drawNeon(ctx, t, opts) {
    const wag = Math.sin(t * 11) * 4.5; // Neon bơi nhanh, vẫy đuôi lẹ

    // Vây đuôi trong suốt viền đỏ nhẹ
    ctx.save();
    ctx.translate(-26, 0);
    ctx.rotate(wag * 0.04);
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(-18, -14 + wag);
    ctx.lineTo(-11, wag * 0.4);
    ctx.lineTo(-18, 14 + wag);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fillStyle = 'rgba(220, 240, 255, 0.75)';
    ctx.fill();
    ctx.strokeStyle = '#5c7c99';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Vây lưng nhỏ
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(-12, -23);
    ctx.lineTo(-14, -10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(220, 240, 255, 0.8)';
    ctx.fill();
    ctx.strokeStyle = '#5c7c99';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Thân cá Neon thon dài
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 13.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d9e6f2';
    ctx.fill();
    ctx.clip();

    // Lưng xanh xám
    ctx.fillStyle = '#4a6b8a';
    ctx.fillRect(-30, -16, 60, 11);

    // Dải đỏ rực nửa sau bụng
    ctx.fillStyle = '#ff2a3c';
    ctx.beginPath();
    ctx.ellipse(-10, 8, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dải xanh neon phát sáng (dấu hiệu nhận diện)
    const neonGrad = ctx.createLinearGradient(22, -2, -20, -2);
    neonGrad.addColorStop(0, '#00ffff');
    neonGrad.addColorStop(0.5, '#00c3ff');
    neonGrad.addColorStop(1, '#0088ff');
    ctx.strokeStyle = neonGrad;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#00f2ff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(18, -3);
    ctx.quadraticCurveTo(0, -4, -18, -1);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Viền ngoài thân
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 13.5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#2c4257';
    ctx.stroke();

    // Vây ngực nhỏ trong suốt
    ctx.save();
    ctx.translate(4, 6);
    ctx.rotate(Math.sin(t * 12) * 0.25);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-9, 8);
    ctx.lineTo(-10, 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fill();
    ctx.strokeStyle = '#5c7c99';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    if (!opts.hideFace) {
      drawDisneyEye(ctx, 16, -2, 5.2, '#00aaff', opts.isBlinking);
    }
  }

  // 5. CÁ MÚN (Platy - cam đốm đen đuôi)
  function drawPlaty(ctx, t, opts) {
    const wag = Math.sin(t * 8.5) * 5;
    const finBeat = Math.sin(t * 8.5 + 1) * 0.22;

    // Vây đuôi tam giác bo tròn
    ctx.save();
    ctx.translate(-26, 0);
    ctx.rotate(wag * 0.035);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.quadraticCurveTo(-16, -16 + wag, -24, -12 + wag);
    ctx.quadraticCurveTo(-20, wag * 0.5, -24, 12 + wag);
    ctx.quadraticCurveTo(-16, 16 + wag, 0, 5);
    ctx.closePath();
    ctx.fillStyle = '#ff9924';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#993d00';
    ctx.stroke();
    ctx.restore();

    // Vây lưng
    ctx.beginPath();
    ctx.moveTo(-12, -18);
    ctx.quadraticCurveTo(-4, -32, 8, -18);
    ctx.closePath();
    ctx.fillStyle = '#ff9924';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#993d00';
    ctx.stroke();

    // Thân cá mún bầu bĩnh
    const bodyGrad = ctx.createRadialGradient(8, -8, 4, 0, 0, 34);
    bodyGrad.addColorStop(0, '#ffd466');
    bodyGrad.addColorStop(0.5, '#ff851b');
    bodyGrad.addColorStop(1, '#d9480f');

    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#993d00';
    ctx.stroke();

    // Đốm đen đặc trưng gần gốc đuôi (Mickey Mouse Platy vibe)
    ctx.fillStyle = '#241a15';
    ctx.beginPath();
    ctx.arc(-18, -1, 5.5, 0, Math.PI * 2);
    ctx.arc(-22, -6, 3, 0, Math.PI * 2);
    ctx.arc(-22, 5, 3, 0, Math.PI * 2);
    ctx.fill();

    // Vây ngực
    ctx.save();
    ctx.translate(4, 8);
    ctx.rotate(finBeat);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-6, 12, -16, 12, -12, 2);
    ctx.closePath();
    ctx.fillStyle = '#ffb347';
    ctx.fill();
    ctx.strokeStyle = '#993d00';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    if (!opts.hideFace) {
      drawBlush(ctx, 16, 7, 6, 4);
      drawDisneyEye(ctx, 18, -4, 7.2, '#4a230a', opts.isBlinking);
      drawSmile(ctx, 22, 6, 0.72, '#6b2600');
    }
  }

  /**
   * Hàm vẽ chính để gọi trong vòng lặp game (requestAnimationFrame)
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} type - 'goldfish' | 'clownfish' | 'betta' | 'neon' | 'platy'
   * @param {number} x - Tọa độ X tâm cá
   * @param {number} y - Tọa độ Y tâm cá
   * @param {object} options - { scale: 1, dir: 1 (phải) | -1 (trái), time: 0, hideFace: false, isBlinking: false }
   */
  function draw(ctx, type, x, y, options = {}) {
    const {
      scale = 1,
      dir = 1,
      time = performance.now() / 1000,
      hideFace = false,
      isBlinking = false,
    } = options;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);

    // Chuyển động nhấp nhô nhẹ theo nước
    const bob = Math.sin(time * 2.5 + x * 0.01) * 2.5;
    ctx.translate(0, bob);

    const opts = { hideFace, isBlinking };

    switch (type) {
      case 'goldfish':
        drawGoldfish(ctx, time, opts);
        break;
      case 'clownfish':
        drawClownfish(ctx, time, opts);
        break;
      case 'betta':
        drawBetta(ctx, time, opts);
        break;
      case 'neon':
        drawNeon(ctx, time, opts);
        break;
      case 'platy':
        drawPlaty(ctx, time, opts);
        break;
      default:
        drawGoldfish(ctx, time, opts);
        break;
    }

    ctx.restore();
  }

  return { draw };
})();
