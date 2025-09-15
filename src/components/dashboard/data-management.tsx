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
import { collection, writeBatch, doc, getDocs, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Loader2, UploadCloud } from "lucide-react";
import initialData from "@/data/students_attendance.json";
import * as XLSX from 'xlsx';

interface DataManagementProps {
  isDbInitialized: boolean;
}

export default function DataManagement({ isDbInitialized }: DataManagementProps) {
  const { toast } = useToast();
  const [isInitializing, setIsInitializing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [dataFile, setDataFile] = useState<File | null>(null);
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
  
  const parseFile = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const fileContent = event.target?.result;
          if (!fileContent) {
            reject(new Error("File content is empty."));
            return;
          }

          if (file.name.endsWith('.csv')) {
            const text = new TextDecoder("utf-8").decode(fileContent as ArrayBuffer);
            const [headerLine, ...lines] = text.trim().split('\n');
            const headers = headerLine.split(',').map(h => h.trim());
            const students = lines.map(line => {
              const values = line.split(',');
              return headers.reduce((obj: any, header, index) => {
                obj[header] = values[index] ? values[index].trim() : '';
                return obj;
              }, {});
            });
            resolve(students);
          } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
            const workbook = XLSX.read(fileContent, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const students = XLSX.utils.sheet_to_json(worksheet);
            resolve(students);
          } else {
            reject(new Error("Unsupported file format. Please use CSV or Excel."));
          }
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsArrayBuffer(file);
    });
  }

  const handleDataUpload = async () => {
    if (!dataFile) {
      toast({ variant: "destructive", description: "Please select a file." });
      return;
    }
    setIsUploading(true);
    try {
        const students = await parseFile(dataFile);
        
        if (!students[0]?.Roll || !students[0]?.FullRoll || !students[0]?.StudentName || !students[0]?.Section) {
            throw new Error("Invalid file format. Required columns: Roll, FullRoll, StudentName, Section");
        }

        const batch = writeBatch(db);
        const studentsRef = collection(db, "students");
        students.forEach((studentData: any) => {
            const docRef = doc(studentsRef);
            batch.set(docRef, {
                roll: String(studentData.Roll),
                fullRoll: String(studentData.FullRoll),
                name: String(studentData.StudentName),
                section: String(studentData.Section),
                status: "A",
                photoUrl: ""
            });
        });
        await batch.commit();
        toast({ title: "Success", description: `${students.length} students uploaded.` });
        setDataFile(null);
        setOpen(false);
      } catch (error: any) {
        toast({ variant: "destructive", title: "Upload Failed", description: error.message });
      } finally {
        setIsUploading(false);
      }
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
            <TabsTrigger value="data">Upload Data</TabsTrigger>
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
          <TabsContent value="data">
            <div className="py-4 space-y-4">
                <p className="text-sm text-muted-foreground">Upload a CSV or Excel file with columns: Roll, FullRoll, StudentName, Section.</p>
                <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="data-file">Data File (CSV/Excel)</Label>
                    <Input id="data-file" type="file" accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" onChange={(e) => setDataFile(e.target.files?.[0] || null)} />
                </div>
                 <Button onClick={handleDataUpload} disabled={isUploading || !dataFile}>
                    {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Upload Data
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
