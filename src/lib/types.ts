export interface Student {
  id: string;
  roll: string;
  fullRoll: string;
  name: string;
  section: string;
  status: "P" | "A";
  photoUrl: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  present: number;
  absent: number;
}
