/*
Response of an endpoint that returns how many rows a bulk write changed, as
Prisma's updateMany and deleteMany report it.
*/

export class CountDto {
  count: number;
}
