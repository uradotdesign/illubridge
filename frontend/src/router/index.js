import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import { setHead } from '../head';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Illustrations', component: HomeView },
    { path: '/saved', name: 'Saved', component: HomeView },
    { path: '/collections', name: 'Collections', component: () => import('../views/CollectionsView.vue') },
    { path: '/about', name: 'About', component: () => import('../views/AboutView.vue') },
    { path: '/manage', name: 'Manage', component: () => import('../views/ManageView.vue') },
    { path: '/guide', name: 'Guide', component: () => import('../views/GuideView.vue') },
    { path: '/illustrations/:slug', name: 'Artwork', component: () => import('../views/ArtworkView.vue') },
    { path: '/:pathMatch(.*)*', name: 'Not found', component: () => import('../views/NotFoundView.vue') },
  ],
  scrollBehavior(to, from, position) {
    if (position) return position;
    if (to.path !== from.path) return { top: 0 };
  },
});
router.afterEach((to, from, failure) => {
  if (!failure && to.name !== 'Artwork') setHead(to);
});
export default router;
