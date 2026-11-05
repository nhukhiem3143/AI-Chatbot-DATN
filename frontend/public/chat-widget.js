/**
 * chat-widget.js — Đặt vào thư mục public/
 * Nhúng vào bất kỳ trang nào bằng: <script src="/chat-widget.js"></script>
 */
(function () {
    // ✅ Fix 1: Singleton — chặn chạy nhiều lần (React StrictMode render 2 lần)
    if (document.getElementById('cw-root')) return;

    // ✅ Fix 2: Không hiện widget trong trang /chat-page (iframe nội bộ)
    if (window.location.pathname === '/chat-page') return;

    var CFG = {
        chatUrl     : '/chat-page',
        popupWidth  : 600,
        popupHeight : 650,
        offsetRight : 20,
        offsetBottom: 20,
        color       : '#d02e44',
        tooltip     : '👋 Xin chào!',
        btnAvatar   : '/src/assets/icons/logo_bot.jpg',
        botName     : 'Cố vấn Học tập',
        botAvatar   : '/src/assets/icons/logo_bot.jpg',
        userAvatar  : '/src/assets/icons/tnut.png',
        sendSound   : '/src/assets/sounds/nhan.mp3',
        thinkSound  : '/src/assets/sounds/go_phim.mp3',
        receiveSound: '/src/assets/sounds/tra_loi.mp3',
        footerText  : 'Phát triển bởi',
        footerBrand : 'TNUT',
        footerLink  : 'https://etali.edu.vn/',
        suggestions : [
            'Hạng tốt nghiệp như thế nào?', 'Điều kiện tốt nghiệp là gì?', 'Các ngành đào tạo của trường?',
            'Các đối tượng tuyển sinh', 'Cách thức đăng ký học phần?', 'Bị điểm F thì phải làm sao?',
            'Thủ tục miễn quốc phòng an ninh', 'Quy chế đào tạo của trường?'
        ]
    };

    var p = new URLSearchParams({
        color: CFG.color, botName: CFG.botName, botAvatar: CFG.botAvatar, userAvatar: CFG.userAvatar,
        sendSound: CFG.sendSound, thinkSound: CFG.thinkSound, receiveSound: CFG.receiveSound,
        footerText: CFG.footerText, footerBrand: CFG.footerBrand, footerLink: CFG.footerLink,
        suggestions: CFG.suggestions.join('|')
    });

    var IFRAME_URL = CFG.chatUrl + '?' + p.toString();

    // CSS
    var style = document.createElement('style');
    style.textContent = `
        @keyframes cw-bounce{0%,20%,50%,80%,100%{transform:translateY(0)}40%{transform:translateY(-5px)}60%{transform:translateY(-3px)}}
        @keyframes cw-fadein{from{opacity:0;transform:scale(.92) translateY(8px)}to{opacity:1;transform:scale(1) translateY(0)}}
        #cw-root{position:fixed;bottom:${CFG.offsetBottom}px;right:${CFG.offsetRight}px;z-index:2147483647;font-family:"Inter","Segoe UI",sans-serif;display:flex;flex-direction:column;align-items:flex-end;gap:10px}
        #cw-tooltip{background:#000;color:#fff;padding:8px 16px;border-radius:12px;font-size:16px;font-weight:bold;position:relative;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,.3);animation:cw-bounce 2s infinite}
        #cw-tooltip::after{content:"";position:absolute;bottom:-8px;right:25px;border-left:8px solid transparent;border-right:8px solid transparent;border-top:8px solid #000}
        #cw-btn{width:65px;height:65px;border-radius:50%;background:#fff;border:4px solid ${CFG.color};cursor:pointer;box-shadow:0 4px 15px rgba(0,0,0,.2);padding:0;overflow:hidden;transition:transform .2s}
        #cw-btn:hover{transform:scale(1.07)}
        #cw-btn img{width:100%;height:100%;object-fit:cover}
        #cw-popup{width:${CFG.popupWidth}px;height:${CFG.popupHeight}px;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,.18);overflow:hidden;background:#fff;position:relative;animation:cw-fadein .22s ease;display:none}
        #cw-close{position:absolute;top:14px;right:16px;z-index:10;background:transparent;border:none;color:#fff;cursor:pointer;width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:22px}
        #cw-close:hover{opacity:.65}
        #cw-iframe{width:100%;height:100%;border:none}
    `;
    document.head.appendChild(style);

    // DOM — tạo tất cả element
    var root     = document.createElement('div');    root.id = 'cw-root';
    var tooltip  = document.createElement('div');    tooltip.id = 'cw-tooltip'; tooltip.textContent = CFG.tooltip;
    var btn      = document.createElement('button'); btn.id = 'cw-btn'; btn.title = 'Mở chat';
    btn.innerHTML = `<img src="${CFG.btnAvatar}" alt="Chat">`;

    var popup    = document.createElement('div');    popup.id = 'cw-popup';
    var closeBtn = document.createElement('button'); closeBtn.id = 'cw-close'; closeBtn.title = 'Đóng';
    closeBtn.innerHTML = '&#10005;';

    var iframe   = document.createElement('iframe');
    iframe.id = 'cw-iframe'; iframe.title = CFG.botName; iframe.allow = 'microphone';
    iframe.dataset.src = IFRAME_URL;

    // ✅ Fix 3: Tất cả element luôn nằm trong DOM, chỉ toggle display — không removeChild/appendChild
    popup.append(closeBtn, iframe);
    root.append(tooltip, btn, popup);

    // ✅ Fix 4: Đợi DOM sẵn sàng rồi mới gắn vào body
    function mount() {
        if (document.getElementById('cw-root')) return; // double-check singleton
        document.body.appendChild(root);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mount);
    } else {
        mount();
    }

    // Logic mở/đóng — ✅ chỉ toggle display, có guard chống double-click
    var isOpen = false;

    function open() {
        if (isOpen) return;
        isOpen = true;
        tooltip.style.display = 'none';
        btn.style.display     = 'none';
        popup.style.display   = 'block';
        if (!iframe.src) iframe.src = iframe.dataset.src; // lazy load iframe
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        popup.style.display   = 'none';
        tooltip.style.display = '';
        btn.style.display     = '';
    }

    btn.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    window.addEventListener('open-chat', function () { if (!isOpen) open(); });

})();