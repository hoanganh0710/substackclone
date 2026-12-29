import { Routes } from '@angular/router';
import { FeedPageComponent } from './features/feed/feed-page.component';

export const routes: Routes = [
  { path: '', component: FeedPageComponent },
  { path: '**', redirectTo: '' },
];
