import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Illustrations', component: HomeView },
    { path: '/saved', name: 'Saved', component: HomeView },
    { path: '/collections', name: 'Collections', component: () => import('../views/CollectionsView.vue') },
    { path: '/about', name: 'About', component: () => import('../views/AboutView.vue') },
    { path: '/manage', name: 'Manage', component: () => import('../views/ManageView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to, from, position) {
    if (position) return position;
    if (to.path !== from.path) return { top: 0 };
  },
});
router.afterEach(to => { document.title = to.name + ' · Illubridge'; });
export default router;
