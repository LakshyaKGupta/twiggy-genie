import { notFound } from "next/navigation";
import { AccountScreen } from "./screen";
export default async function Page({params}:{params:Promise<{screen:string}>}){
 const {screen}=await params;
 if(!["signup","login","onboarding","settings","orders"].includes(screen))notFound();
 return <AccountScreen screen={screen}/>;
}
