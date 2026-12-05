/// Шрифты для PDF вшиты в бинарник (Б8 §9.2).
/// Пустые заглушки создаёт build.rs, реальные файлы — npm run prepare:fonts.
const REGULAR: &[u8] = include_bytes!("../../resources/fonts/Inter-Regular.ttf");
const BOLD: &[u8] = include_bytes!("../../resources/fonts/Inter-Bold.ttf");

pub fn regular() -> &'static [u8] {
    REGULAR
}

pub fn bold() -> &'static [u8] {
    BOLD
}

/// Гард: пустая заглушка не должна уехать в PDF (Б7 §19.3).
pub fn is_prepared() -> bool {
    REGULAR.len() > 10_000 && BOLD.len() > 10_000
}
