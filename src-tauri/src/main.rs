// Убирает лишнее консольное окно в релизной сборке на Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    expert_survey_lib::run();
}
