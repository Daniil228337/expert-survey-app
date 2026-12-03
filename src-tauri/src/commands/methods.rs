use crate::error::AppError;
use crate::methods::base::MethodDescriptor;
use crate::state::AppState;
use tauri::State;

/// Список методик с описаниями для конструктора (Б1 §5.2, Б3 §4.5).
#[tauri::command]
pub fn list_methods(state: State<'_, AppState>) -> Result<Vec<MethodDescriptor>, AppError> {
    Ok(state.registry.list())
}
