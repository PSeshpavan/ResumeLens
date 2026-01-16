import { Routes } from '@angular/router';
import { IngestComponent } from './pages/ingest/ingest.component';
import { ChatComponent } from './pages/chat/chat.component';
import { MatchJDComponent } from './pages/match-jd/match-jd.component';

export const routes: Routes = [
    { path: '', redirectTo: 'chat', pathMatch: 'full' },
    { path: 'ingest', component: IngestComponent },
    { path: 'chat', component: ChatComponent },
    { path: 'match-jd', component: MatchJDComponent }
];
