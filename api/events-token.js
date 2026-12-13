import { events } from 'hatchable';
export const access = 'public';
export default async function(req,res){res.json(await events.grant(['inventory']));}