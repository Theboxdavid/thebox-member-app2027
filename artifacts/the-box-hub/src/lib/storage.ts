import { Student, WeeklyTopic, Notice } from "../types";
import { DEFAULT_TOPIC, DEMO_STUDENTS } from "../data/defaults";

export interface GalleryPhoto {
  id: string;
  src: string;
  caption: string;
  uploadedAt: string;
}

const STORAGE_KEY_GALLERY = "thebox-gallery-v1";
const STORAGE_KEY_STUDENTS = "thebox-ticket-alert-demo-v3-students";
const STORAGE_KEY_TOPIC = "thebox-weekly-topic-v1";

export function loadStudents(): Student[] {
  const data = localStorage.getItem(STORAGE_KEY_STUDENTS);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      console.error("Failed to parse students from localStorage", e);
    }
  }
  saveStudents(DEMO_STUDENTS);
  return DEMO_STUDENTS;
}

export function saveStudents(students: Student[]) {
  localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(students));
}

export function loadTopic(): WeeklyTopic {
  const data = localStorage.getItem(STORAGE_KEY_TOPIC);
  if (data) {
    try {
      return JSON.parse(data);
    } catch (e) {
      console.error("Failed to parse topic from localStorage", e);
    }
  }
  saveTopic(DEFAULT_TOPIC);
  return DEFAULT_TOPIC;
}

export function saveTopic(topic: WeeklyTopic) {
  localStorage.setItem(STORAGE_KEY_TOPIC, JSON.stringify(topic));
}

export function resetDemoData() {
  saveStudents(DEMO_STUDENTS);
  saveTopic(DEFAULT_TOPIC);
}

export function loadGallery(): GalleryPhoto[] {
  const data = localStorage.getItem(STORAGE_KEY_GALLERY);
  if (data) {
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  }
  return [];
}

export function saveGallery(photos: GalleryPhoto[]) {
  localStorage.setItem(STORAGE_KEY_GALLERY, JSON.stringify(photos));
}

const STORAGE_KEY_NOTICES = "thebox-notices-v1";

export function loadNotices(): Notice[] {
  const data = localStorage.getItem(STORAGE_KEY_NOTICES);
  if (data) {
    try { return JSON.parse(data); } catch { return []; }
  }
  return [];
}

export function saveNotices(notices: Notice[]) {
  localStorage.setItem(STORAGE_KEY_NOTICES, JSON.stringify(notices));
}
