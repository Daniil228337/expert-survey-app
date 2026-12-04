fn main() {
    // Заглушки ресурсов: include_str! должен находить файл даже до первой сборки фронтенда.
    let dir = std::path::Path::new("resources");
    if std::fs::create_dir_all(dir).is_ok() {
        for name in ["survey_bundle.html", "report_bundle.html"] {
            let path = dir.join(name);
            if !path.exists() {
                let _ = std::fs::write(
                    &path,
                    "<!doctype html><meta charset=\"utf-8\"><title>bundle placeholder</title>",
                );
            }
        }
    }
    tauri_build::build();
}
