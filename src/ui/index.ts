/**
 * The UI bridge. The module imports shared UI parts ONLY from this file.
 * In the real dashboard this file will point to the real components, so no
 * other file in the module needs to change.
 */
export { cn } from "@/lib/utils";
export { LOCALES, LOCALE_LABEL, isRtl, localeFontClass, localeTextProps } from "@/lib/locale";
export { Button } from "@/components/ui/button";
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
export { Badge } from "@/components/ui/badge";
export { Input, Textarea } from "@/components/ui/input";
export { Label } from "@/components/ui/label";
export { Switch } from "@/components/ui/switch";
export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
export { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
export { Skeleton } from "@/components/ui/skeleton";
export { Alert } from "@/components/ui/alert";
export {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
export { Toaster } from "@/components/ui/sonner";
export {
  StatCard,
  Delta,
  SampleDataBadge,
  StatusPill,
  SegmentedControl,
  ShareBar,
  SectionHeading,
} from "@/components/dashboard/parts";
export { toast } from "sonner";
export { readXlsxRows } from "./readSpreadsheet";
