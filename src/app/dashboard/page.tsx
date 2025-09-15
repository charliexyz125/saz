"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  query,
  where,
  getDocs,
  writeBatch,
  addDoc,
} from "firebase/firestore";
import { auth, db, storage } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import type { Student } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Check, X, User as UserIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Header from "@/components/dashboard/header";
import DataManagement from "@/components/dashboard/data-management";

const SECTIONS = [
  "DC-01", "DC-02", "DC-03", "DC-04",
  "DG-01", "DG-02", "DG-03", "DG-04", "DG-24",
  "DN-01", "DQ-01", "DU-01", "DW-04",
  "DY-01", "DY-02", "DY-04", "DY-24", "SDY-01"
];

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>("all");
  const [isDbInitialized, setIsDbInitialized] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
      } else {
        router.push("/");
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (user) {
      const studentsCollection = collection(db, "students");
      const unsubscribe = onSnapshot(studentsCollection, (snapshot) => {
        const studentsData = snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() } as Student)
        );
        setStudents(studentsData);
        if (studentsData.length > 0) {
          setIsDbInitialized(true);
        }
      });
      return () => unsubscribe();
    }
  }, [user]);

  const handleStatusChange = async (studentId: string, status: "P" | "A") => {
    const studentDocRef = doc(db, "students", studentId);
    try {
      await updateDoc(studentDocRef, { status });
      toast({
        title: "Success",
        description: `Student marked as ${status === "P" ? "Present" : "Absent"}.`,
        duration: 2000,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update status.",
      });
    }
  };

  const filteredStudents = useMemo(() => {
    if (selectedSection === "all") return students;
    return students.filter((s) => s.section === selectedSection);
  }, [students, selectedSection]);

  const stats = useMemo(() => {
    const total = filteredStudents.length;
    const present = filteredStudents.filter((s) => s.status === "P").length;
    const absent = total - present;
    // In this logic, 'remaining' is 0 as we only have Present/Absent.
    return { total, present, absent, remaining: 0 };
  }, [filteredStudents]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null; // Redirect is handled in useEffect
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header user={user} />
      <main className="flex-1 p-4 md:p-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <UserIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Present</CardTitle>
              <Check className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.present}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Absent</CardTitle>
              <X className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.absent}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Remaining to Mark</CardTitle>
               <UserIcon className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.remaining}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-col md:flex-row items-center gap-4">
             <h2 className="text-xl font-semibold flex-1">Student List</h2>
             <div className="flex items-center gap-4">
                <Select value={selectedSection} onValueChange={setSelectedSection}>
                  <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Select Section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sections</SelectItem>
                    {SECTIONS.map((sec) => (
                      <SelectItem key={sec} value={sec}>
                        {sec}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <DataManagement isDbInitialized={isDbInitialized} />
             </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Photo</TableHead>
                    <TableHead>Roll No</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length > 0 ? (
                    filteredStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <Avatar>
                            <AvatarImage src={student.photoUrl} alt={student.name} data-ai-hint="student portrait" />
                            <AvatarFallback>{student.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                        </TableCell>
                        <TableCell className="font-medium">{student.roll}</TableCell>
                        <TableCell>{student.name}</TableCell>
                        <TableCell>{student.section}</TableCell>
                        <TableCell className="text-center">
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                              student.status === "P"
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}>
                            {student.status === "P" ? "Present" : "Absent"}
                          </span>
                        </TableCell>
                        <TableCell className="text-center space-x-2">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 text-green-600 hover:bg-green-100"
                            onClick={() => handleStatusChange(student.id, "P")}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 text-red-600 hover:bg-red-100"
                            onClick={() => handleStatusChange(student.id, "A")}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-10">
                        No students found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
