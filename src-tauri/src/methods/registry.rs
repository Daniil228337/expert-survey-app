#![allow(dead_code)]
use crate::methods::base::{MethodDescriptor, WeightingMethod};
use std::collections::HashMap;

/// Реестр зарегистрированных методик.
pub struct MethodRegistry {
    methods: HashMap<String, Box<dyn WeightingMethod>>,
}

impl MethodRegistry {
    pub fn new() -> Self {
        Self {
            methods: HashMap::new(),
        }
    }

    pub fn register(&mut self, method: Box<dyn WeightingMethod>) {
        let id = method.id().to_string();
        self.methods.insert(id, method);
    }

    pub fn get(&self, id: &str) -> Option<&dyn WeightingMethod> {
        self.methods.get(id).map(|m| m.as_ref())
    }

    pub fn list(&self) -> Vec<MethodDescriptor> {
        self.methods
            .values()
            .map(|m| MethodDescriptor {
                id: m.id().to_string(),
                display_name: m.display_name().to_string(),
                description: m.description().to_string(),
                input_type: m.input_type().to_string(),
                complexity: "low".to_string(),
                comparisons_formula: m.comparisons_formula(4),
                survey_steps: m.survey_steps(),
                has_scale: false,
                has_holdout: false,
            })
            .collect()
    }
}

impl Default for MethodRegistry {
    fn default() -> Self {
        Self::new()
    }
}
