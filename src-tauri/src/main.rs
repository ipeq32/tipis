// Windows'ta konsol penceresi açılmasın.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Linux: şeridin konumu, her zaman üstte kalması ve tıklama geçirmesi X11'de (Wayland'da XWayland) çalışır
    // (Electron sürümündeki --ozone-platform=x11 ile aynı neden).
    #[cfg(target_os = "linux")]
    if std::env::var_os("GDK_BACKEND").is_none() {
        std::env::set_var("GDK_BACKEND", "x11");
    }
    tipis_lib::run()
}
