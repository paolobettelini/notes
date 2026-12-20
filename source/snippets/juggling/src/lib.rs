use juggling_core::animation::{AnimationKind, AnimationSpec};
use juggling_core::jml::{PatternRecord, parse_jml};
use juggling_renderer::canvas::{self, RenderSettings};
use wasm_bindgen::prelude::*;
use web_sys::{CanvasRenderingContext2d, HtmlCanvasElement};

#[wasm_bindgen]
pub struct Player {
    canvas: HtmlCanvasElement,
    context: CanvasRenderingContext2d,
    spec: AnimationSpec,
    settings: RenderSettings,
}

#[wasm_bindgen]
impl Player {
    #[wasm_bindgen(constructor)]
    pub fn new(
        canvas: HtmlCanvasElement,
        config: &str,
        xml: Option<String>,
        index: usize,
        theme: String,
    ) -> Result<Player, JsValue> {
        let record = match xml {
            Some(xml) => parse_jml(&xml)?
                .records
                .into_iter()
                .filter(PatternRecord::is_playable)
                .nth(index)
                .ok_or("No playable JML pattern at this index")?,
            None => PatternRecord::siteswap("", config),
        };
        let spec = AnimationSpec::from_record(&record)?;
        if let AnimationKind::Unavailable(message) = &spec.kind {
            return Err(message.into());
        }
        let context = canvas
            .get_context("2d")?
            .ok_or("Canvas unavailable")?
            .dyn_into()?;
        let settings = RenderSettings {
            theme,
            speed: 1.,
            zoom: 1.,
            camera_yaw: 0.,
            camera_pitch: std::f64::consts::FRAC_PI_2,
            camera_pan_x: 0.,
            camera_pan_y: 0.,
            camera_pan_z: 0.,
            paused: false,
            show_trails: false,
            show_grid: false,
            show_title: false,
            show_axes: false,
            stereo: false,
            catch_sound: false,
            bounce_sound: false,
            border_pixels: 12,
            hide_jugglers: vec![],
            selected_event: None,
            selected_position: None,
            position_edit_handle: None,
        };
        Ok(Self {
            canvas,
            context,
            spec,
            settings,
        })
    }

    pub fn display(&mut self, trails: bool, grid: bool, title: bool, axes: bool) {
        self.settings.show_trails = trails;
        self.settings.show_grid = grid;
        self.settings.show_title = title;
        self.settings.show_axes = axes;
    }

    pub fn frame(&mut self, seconds: f64, yaw: f64, pitch: f64, zoom: f64) {
        self.settings.camera_yaw = yaw.to_radians();
        self.settings.camera_pitch = pitch.to_radians();
        self.settings.zoom = zoom;
        canvas::draw(
            &self.canvas,
            &self.context,
            &self.spec,
            &self.settings,
            seconds,
        );
    }
}
