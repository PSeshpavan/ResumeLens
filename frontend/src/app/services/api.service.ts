import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private apiUrl = 'http://localhost:8000';

  constructor(private http: HttpClient) {}

  ingest(files: File[]): Observable<any> {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    return this.http.post(`${this.apiUrl}/ingest`, formData);
  }

  chat(query: string, sessionId?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/chat`, { query, session_id: sessionId });
  }

  matchJD(jobDescription: string, targetRole?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/match-jd`, { job_description: jobDescription, target_role: targetRole });
  }
}
