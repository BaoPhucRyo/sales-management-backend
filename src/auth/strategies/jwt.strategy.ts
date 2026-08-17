import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from "passport-jwt";
import { PrismaService } from "../../..//src/prisma/prisma.service.js";
@Injectable()

export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        private readonly prisma: PrismaService
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: process.env.JWT_SECRET!
        })
    }
    async validate(payload: {
        sub: string,
        email: string,
        password: string
    }) {
        const user = await this.prisma.user.findUnique({
            where: {
                id: payload.sub,
            },
            include: {
                role: true
            }
        })

        if (!user || !user.isActive) {
            throw new UnauthorizedException('Người dùng không tồn tại hoặc đã vô hiệu hóa!')
        }
        return {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            roleId: user.roleId,
            role: user.role.name,
        }
    }
}