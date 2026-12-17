// Tıpış hafif kabuk (Tauri): Electron yerine işletim sisteminin kendi web motoru (Windows WebView2, macOS WKWebView,
// Linux WebKitGTK). Oyunun web derlemesi (../dist) aynen kullanılır. Şimdilik deneme: şerit + sayfanın kendi demosu;
// sayfa parametreleri TIPIS_SORGU ortam değişkeninden gelir (ölçüm senaryoları aynı kalsın diye).

use tauri::{PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let sorgu = std::env::var("TIPIS_SORGU").unwrap_or_else(|_| "kaynak=sayfa&demo=1".into());
            let betik = format!("window.__TIPIS_SORGU = {};", serde_json::to_string(&sorgu)?);
            let w = WebviewWindowBuilder::new(app, "serit", WebviewUrl::App("index.html".into()))
                .title("Tıpış")
                .initialization_script(&betik)
                .decorations(false)
                .transparent(true)
                .always_on_top(true)
                .skip_taskbar(true)
                .resizable(false)
                .focused(false)
                .shadow(false)
                .visible(false)
                .build()?;
            if let Some(m) = w.primary_monitor()? {
                let olcek = m.scale_factor();
                let alan = m.work_area();
                let h = (320.0 * olcek) as u32;
                w.set_size(PhysicalSize::new(alan.size.width, h))?;
                w.set_position(PhysicalPosition::new(alan.position.x, alan.position.y + alan.size.height as i32 - h as i32))?;
            }
            // Önce göster: GTK penceresi ekrana çıkmadan tıklama geçirme ayarlanamaz (tao boş pencerede çöker).
            w.show()?;
            w.set_ignore_cursor_events(true)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Tıpış açılamadı");
}
