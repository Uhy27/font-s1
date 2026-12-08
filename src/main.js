import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "./assets/css/theme.css";
import router from "./router.js";

const app = createApp(App);
const pinia = createPinia();

app.use(pinia); // Đăng ký Pinia quản lý trạng thái tập trung
app.use(router); // Đăng ký Vue Router
app.mount("#app");
