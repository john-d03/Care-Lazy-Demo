import { installDemoDriver } from "./demo/install";

// Arm the demo driver as soon as the plugin loads, on every page of CARE.
installDemoDriver();

const manifest = {
  plugin: "care_lazydemo_fe",
};

export default manifest;
