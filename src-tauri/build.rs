fn main() {
    // Заглушки ресурсов: include_str!/include_bytes! должны находить файл
    // даже до первой сборки фронтенда и подготовки шрифтов.
    let resources = std::path::Path::new("resources");
    if std::fs::create_dir_all(resources).is_ok() {
        for name in ["survey_bundle.html", "report_bundle.html"] {
            let path = resources.join(name);
            if !path.exists() {
                let _ = std::fs::write(
                    &path,
                    "<!doctype html><meta charset=\"utf-8\"><title>bundle placeholder</title>",
                );
            }
        }
    }

    let fonts = std::path::Path::new("resources/fonts");
    if std::fs::create_dir_all(fonts).is_ok() {
        for name in ["Inter-Regular.ttf", "Inter-Bold.ttf"] {
            let path = fonts.join(name);
            if !path.exists() {
                let _ = std::fs::write(&path, b"");
            }
        }
    }

    tauri_build::build();
}
