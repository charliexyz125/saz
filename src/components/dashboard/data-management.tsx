"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { db, storage } from "@/lib/firebase";
import { collection, writeBatch, addDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Loader2, UploadCloud } from "lucide-react";
import initialData from "@/data/students_attendance.json";

interface DataManagementProps {
  isDbInitialized: boolean;
}

export default function DataManagement({ isDbInitialized }: DataManagementProps) {
  const { toast } = useToast();
  const [isInitializing, setIsInitializing] = useState(false);
  const [isUploadingCsv, setIsUploadingCsv] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [photoFiles, setPhotoFiles] = useState<FileList | null>(null);
  const [open, setOpen] = useState(false);

  const handleInitialize = async () => {
    if (isDbInitialized) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Database is already initialized.",
      });
      return;
    }
    setIsInitializing(true);
    try {
      const studentsRef = collection(db, "students");
      const batch = writeBatch(db);
      initialData.students.forEach((student) => {
        const docRef = doc(studentsRef);
        batch.set(docRef, {
            roll: student.Roll,
            fullRoll: student.FullRoll,
            name: student.StudentName,
            section: student.Section,
            status: student.status,
            photoUrl: student.photoUrl,
        });
      });
      await batch.commit();
      toast({
        title: "Success",
        description: `${initialData.students.length} students have been imported.`,
      });
      setOpen(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Initialization Failed",
        description: error.message,
      });
    } finally {
      setIsInitializing(false);
    }
  };
  
  const parseCSV = (fileContent: string): any[] => {
    const [headerLine, ...lines] = fileContent.trim().split('\n');
    const headers = headerLine.split(',').map(h => h.trim());
    return lines.map(line => {
      const values = line.split(',');
      return headers.reduce((obj: any, header, index) => {
        obj[header] = values[index] ? values[index].trim() : '';
        return obj;
      }, {});
    });
  }

  const handleCsvUpload = async () => {
    if (!csvFile) {
      toast({ variant: "destructive", description: "Please select a CSV file." });
      return;
    }
    setIsUploadingCsv(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const csvContent = event.target?.result as string;
        const students = parseCSV(csvContent);
        
        if (!students[0]?.Roll || !students[0]?.FullRoll || !students[0]?.StudentName || !students[0]?.Section) {
            throw new Error("Invalid CSV format. Required headers: Roll, FullRoll, StudentName, Section");
        }

        const batch = writeBatch(db);
        const studentsRef = collection(db, "students");
        students.forEach(studentData => {
            const docRef = doc(studentsRef);
            batch.set(docRef, {
                roll: studentData.Roll,
                fullRoll: studentData.FullRoll,
                name: studentData.StudentName,
                section: studentData.Section,
                status: "A",
                photoUrl: ""
            });
        });
        await batch.commit();
        toast({ title: "Success", description: `${students.length} students uploaded.` });
        setCsvFile(null);
        setOpen(false);
      } catch (error: any) {
        toast({ variant: "destructive", title: "CSV Upload Failed", description: error.message });
      } finally {
        setIsUploadingCsv(false);
      }
    };
    reader.readAsText(csvFile);
  };
  
  const handlePhotoUpload = async () => {
    if (!photoFiles || photoFiles.length === 0) {
        toast({ variant: "destructive", description: "Please select photo files." });
        return;
    }
    setIsUploadingPhotos(true);
    let successCount = 0;
    const errors: string[] = [];

    const studentsRef = collection(db, "students");
    const allStudentsSnapshot = await getDocs(studentsRef);
    const rollToDocIdMap = new Map<string, string>();
    allStudentsSnapshot.forEach(doc => {
        rollToDocIdMap.set(doc.data().roll, doc.id);
    });

    for (const file of Array.from(photoFiles)) {
        const rollNumber = file.name.split('.')[0];
        const docId = rollToDocIdMap.get(rollNumber);
        if (!docId) {
            errors.push(`Student with Roll No. ${rollNumber} not found.`);
            continue;
        }

        try {
            const storageRef = ref(storage, `students/${file.name}`);
            await uploadBytes(storageRef, file);
            const photoUrl = await getDownloadURL(storageRef);
            await updateDoc(doc(db, "students", docId), { photoUrl });
            successCount++;
        } catch (error: any) {
            errors.push(`Failed to upload photo for Roll No. ${rollNumber}.`);
        }
    }

    toast({ title: "Photo Upload Complete", description: `${successCount} photos uploaded. ${errors.length} errors.` });
    if (errors.length > 0) {
        toast({ variant: "destructive", title: "Upload Errors", description: errors.slice(0, 3).join(" ") + (errors.length > 3 ? "..." : "") });
    }
    setIsUploadingPhotos(false);
    setPhotoFiles(null);
    if(errors.length === 0) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><UploadCloud className="mr-2 h-4 w-4" /> Data Management</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Data Management</DialogTitle>
          <DialogDescription>
            Import student data and photos, or initialize the database.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="init" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="init">Initialize</TabsTrigger>
            <TabsTrigger value="csv">Upload CSV</TabsTrigger>
            <TabsTrigger value="photos">Upload Photos</TabsTrigger>
          </TabsList>
          <TabsContent value="init">
            <div className="py-4 space-y-4 text-center">
                <p className="text-sm text-muted-foreground">
                    Populate the database with the initial set of students. This can only be done once on an empty database.
                </p>
                <Button onClick={handleInitialize} disabled={isInitializing || isDbInitialized}>
                    {isInitializing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isDbInitialized ? "Database Initialized" : "Initialize Database"}
                </Button>
            </div>
          </TabsContent>
          <TabsContent value="csv">
            <div className="py-4 space-y-4">
                <p className="text-sm text-muted-foreground">Upload a CSV with columns: Roll, FullRoll, StudentName, Section.</p>
                <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="csv-file">CSV File</Label>
                    <Input id="csv-file" type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} />
                </div>
                 <Button onClick={handleCsvUpload} disabled={isUploadingCsv || !csvFile}>
                    {isUploadingCsv && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Upload CSV
                </Button>
            </div>
          </TabsContent>
          <TabsContent value="photos">
            <div className="py-4 space-y-4">
                <p className="text-sm text-muted-foreground">Upload student photos. Name files as [RollNo].jpg (e.g., 11101.jpg).</p>
                <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="photo-files">Photo Files</Label>
                    <Input id="photo-files" type="file" multiple accept="image/*" onChange={(e) => setPhotoFiles(e.target.files)} />
                </div>
                <Button onClick={handlePhotoUpload} disabled={isUploadingPhotos || !photoFiles}>
                    {isUploadingPhotos && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Upload Photos
                </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
